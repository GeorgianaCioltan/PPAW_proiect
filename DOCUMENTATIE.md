# Documentație Proiect PPAW — CLUTCH (Tournament Manager)

**Tema aleasă:** CLUTCH — Platformă de organizare a turneelor de jocuri video  
**Student:** Cioltan I. Georgiana (Grupa `3711a`)  
**Tehnologii utilizate:** Node.js, Express.js v5, TypeScript 7, PostgreSQL, Prisma ORM 5, EJS, Bootstrap 5, Awilix DI, Winston, RabbitMQ (`amqplib`)  
**Repository Git:** `https://github.com/GeorgianaCioltan/PPAW_proiect`

---

## 1. Proiectare

### 1.1 Paradigme utilizate

Proiectul **CLUTCH** îmbină paradigmele moderne de dezvoltare web studiate în laboratoarele PPAW 1–13:

1. **Arhitectură Multi-Tier (Layered Architecture)** *(Lab 2 & Lab 10)*:
   - **Presentation Layer:** Controllere Express subțiri (`*.controller.ts`, `turneu.api.controller.ts`), middleware HTTP ([`infrastructure/http.middleware.ts`](infrastructure/http.middleware.ts)) și șabloane modulare EJS (`views/`, `views/partials/`).
   - **Business Logic Layer:** Servicii dedicate (`services/turneu.service.ts`, `services/inscriere.service.ts`, `services/sponsor.service.ts`, `services/notificare.service.ts`) responsabile de regulile de business, validare, maparea DTO/ViewModel, tranzacții și caching.
   - **Data Access Layer:** Clase `Accessor` tipizate (`turneu.accessor.ts`, `inscriere.accessor.ts`, `sponsor.accessor.ts`, `notificare.accessor.ts`) care încapsulează interogările Prisma către PostgreSQL.
   - **Infrastructure & Domain Contracts:** Container IoC (`infrastructure/container.configurer.ts`), încărcare mediu (`infrastructure/env.loader.ts`), cache (`infrastructure/memory-cache.service.ts`), logging (`infrastructure/logger.service.ts`), validare/erori (`infrastructure/validation.ts`, `infrastructure/errors.ts`), interfețe (`interfaces/`) și modele/DTO-uri (`*.model.ts`, `*.dto.ts`).
2. **MVC (Model–View–Controller)** *(Lab 5 & Lab 6)*:
   - Implementat pentru modulele web (`/turnee`, `/inscrieri`, `/sponsori`, `/notificari`), folosind **EJS** cu partial-uri reutilizabile (`head.ejs`, `navbar.ejs`, `footer.ejs`) și ViewModel-uri dedicate (`TurneuViewModel`, `InscriereIndexViewModel`, `InscriereCreateViewModel`) inclusiv pentru relații cu chei străine.
3. **Web API RESTful + Front-End dinamic (`fetch()`)** *(Lab 7 & Lab 8)*:
   - API JSON pe `/api/turnee` (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`) protejat prin DTO-uri (`TurneuApiDto`, `CreateTurneuDto`, `UpdateTurneuDto`) și consumat asincron în [`views/api-dashboard.ejs`](views/api-dashboard.ejs).
4. **ORM Code First** *(Lab 4)*:
   - Modelele relaționale sunt declarate în [`prisma/schema.prisma`](prisma/schema.prisma) (`13` modele), iar schema PostgreSQL evoluează prin migrări SQL versionate în `prisma/migrations/` (spre deosebire de *Database First / Schema First* din Lab 3).
5. **Soft Delete vs. Hard Delete** *(Lab 9)*:
   - **Soft Delete (`IsDeleted = true`)** pentru `Turneu` și `Sponsor` (cu blocarea modificărilor ulterioare pe înregistrările șterse și păstrarea istoricului financiar/înscrierilor).
   - **Hard Delete** (ștergere fizică) pentru `Notificare`.
6. **Dependency Injection (IoC)** *(Lab 10)*:
   - Decuplare completă prin interfețe (`interfaces/`) și container `awilix` cu per-request scope și durate de viață comutabile (`SINGLETON`, `SCOPED`, `TRANSIENT`).
7. **In-Memory Caching & Structured Logging** *(Lab 11)*:
   - `MemoryCacheService` (`ICache`) cu TTL absolut, limită de capacitate și invalidare coordonată, alături de `LogManager` peste `winston` și `winston-daily-rotate-file`.
8. **Code Review, Securitate & Testare Automată** *(Lab 12)*:
   - Audit complet *Before/After* ([`CODE_REVIEW.md`](CODE_REVIEW.md)), protecție CSRF Double-Submit Cookie, DOM XSS-safe, validare centralizată `:id`, rate limiting API și suite de teste automate (`node:test`).
9. **Event-Driven Architecture (Pub/Sub in-process) & Messaging cu RabbitMQ** *(Lab 13)*:
   - **Pub/Sub in-process:** `EventPublisher`, `ConsumerService`, `IConsumer<T>` cu ordonare `ExecutionPriority` și izolare per-consumator a excepțiilor pentru evenimentul `TurneuActualizat`.
   - **Message Queue + Worker + DLQ:** comanda `TrimiteEmailConfirmareInscriere` trimisă prin `CommandSender` către coada durabilă `comenzi.inscriere` (cu `comenzi.dlx` / `comenzi.inscriere.dlq`) și procesată asincron de procesul separat [`worker/inscriere-worker.ts`](worker/inscriere-worker.ts).
   - **Pub/Sub prin RabbitMQ Fanout:** `TurneuUpdatedForwarder` + `TurneuEventsSubscriber` (cozi exclusive temporare pe exchange-ul `evenimente.turnee`) pentru invalidarea sincronizată a cache-ului între instanțe multiple.

---

### 1.2 De ce au fost alese aceste paradigme și tehnologii?

| Alegere tehnică | Motivație și avantaje pentru platforma CLUTCH |
| :--- | :--- |
| **Node.js + Express.js v5 + TypeScript** | Ecosistem unitar JS/TS pentru backend și client, propagare nativă a erorilor asincrone în Express 5 și verificare statică strictă (`strict: true`) prin TypeScript. |
| **PostgreSQL + Prisma ORM (Code First)** | Modelează natural relațiile complexe ale platformei (`Utilizator`, `Joc`, `Turneu`, `Echipa`, `Meci`, `Inscriere`, `Factura`, `FeedbackComportament`), garantează interogări parametrizate și permite migrări reproductibile pe orice mediu. |
| **MVC (EJS) + REST API (hibrid)** | MVC oferă formulare server-side rapide și sigure (cu escape automat `<%= ... %>` și protecție CSRF), iar REST API-ul permite integrarea cu interfețe dinamice `fetch()` și clienți externi (Postman). |
| **DTO-uri și ViewModel-uri separate** | Asigură *Information Hiding* (câmpurile interne `IsDeleted`, `JocId` nu sunt expuse pe `/api/turnee`) și previn manipularea datelor critice din client (de ex. calculul taxei de înscriere are loc exclusiv pe server din baza de date). |
| **Soft Delete pe `Turneu` și `Sponsor`** | Păstrează integritatea referențială și istoricul financiar al înscrierilor și sponsorizărilor. |
| **Awilix DI + Business Layer** | Elimină cuplajul strâns (`new`), menține controllerele subțiri și permite testarea unitară cu mock-uri pe interfețe. |
| **MemoryCache + Winston** | Reduce interogările redundante către PostgreSQL și oferă trasabilitate completă a operațiilor și erorilor în fișiere zilnice. |
| **Pub/Sub & RabbitMQ (`amqplib`)** | Decuplează efectele secundare (audit, notificări, invalidare cache multi-instanță prin `fanout`) și procesează asincron într-un Worker separat confirmările de înscriere fără a întârzia răspunsul HTTP. |

---

### 1.3 Arhitectura aplicației

```mermaid
flowchart TD
    Client["Browser / Postman / API Dashboard (fetch)"] --> MW["Middleware (Security Headers, CSRF, Rate Limit, DI Scope, Param :id)"]
    MW --> App["app.ts (Express v5 Router + Global Error Handler)"]

    App -->|"MVC /turnee"| TC["TurneuController"]
    App -->|"API /api/turnee"| TAC["TurneuApiController"]
    App -->|"MVC /inscrieri"| IC["InscriereController"]
    App -->|"API /api/inscrieri"| IAC["InscriereApiController"]
    App -->|"MVC /sponsori"| SC["SponsorController"]
    App -->|"MVC /notificari"| NC["NotificareController"]

    TC --> TS["TurneuService"]
    TAC --> TS
    IC --> IS["InscriereService"]
    IAC --> IS
    SC --> SS["SponsorService"]
    NC --> NS["NotificareService"]

    TS -->|"TurneuActualizat"| EP["EventPublisher + ConsumerService"]
    EP -->|"Forwarder"| RMQ[("RabbitMQ Broker")]
    EP -->|"Audit"| Audit["AuditService (logs/audit.log)"]
    EP -->|"Notificare"| NA
    RMQ -->|"fanout: evenimente.turnee"| Sub["TurneuEventsSubscriber"]
    Sub --> Cache["MemoryCacheService (ICache - Singleton)"]

    IS -->|"TrimiteEmailConfirmareInscriere"| CS["CommandSender"]
    CS -->|"queue: comenzi.inscriere"| RMQ
    RMQ -->|"prefetch=1, manual ack"| Worker["Worker Process (worker/inscriere-worker.ts)"]
    RMQ -.->|"nack requeue=false"| DLQ["comenzi.dlx -> comenzi.inscriere.dlq"]

    TS --> Cache
    IS --> Cache
    SS --> Cache
    NS --> Cache

    TS --> TA["TurneuAccessor"]
    IS --> IA["InscriereAccessor"]
    IS --> TA
    SS --> SA["SponsorAccessor"]
    NS --> NA["NotificareAccessor"]

    TA --> Prisma["PrismaClient (Singleton)"]
    IA --> Prisma
    SA --> Prisma
    NA --> Prisma
    Prisma --> DB[("PostgreSQL (lab4_codefirst)")]

    TC -.->|"render"| Views["views/*.ejs + views/partials/*.ejs"]
    IC -.->|"render"| Views
    SC -.->|"render"| Views
    NC -.->|"render"| Views
    App -.->|"render /api-dashboard"| Views

    DI["ContainerConfigurer (Awilix IoC)"] -.->|"configurează & injectează"| App
    Logger["LogManager (Winston + DailyRotateFile)"] -.->|"consolă & logs/"| Logs["logs/log.txt & log.YYYYMMDD.txt"]
```

#### Modulele aplicației și interacțiunea dintre ele

| Modul / Director | Fișiere reprezentative | Rol în arhitectură |
| :--- | :--- | :--- |
| **Entry Point & Routing** | [`app.ts`](app.ts) | Expune `createApp()`, configurează motorul EJS (inclusiv din `dist/`), aplică middleware-urile, pornește `TurneuEventsSubscriber`, definește rutele MVC/API, citește `--port` / `PORT` și gestionează `SIGINT`/`SIGTERM`. |
| **Contracte Partajate** | [`shared/messages/`](shared/messages/index.ts), [`shared/rabbitmq/`](shared/rabbitmq/index.ts) | Definește evenimentul `TurneuActualizat`, comanda `TrimiteEmailConfirmareInscriere`, constantele și topologia RabbitMQ (cozi durabile, DLX/DLQ, exchange `fanout`) partajate între aplicația web și Worker. |
| **Infrastructură** | [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts), [`infrastructure/http.middleware.ts`](infrastructure/http.middleware.ts), [`infrastructure/memory-cache.service.ts`](infrastructure/memory-cache.service.ts), [`infrastructure/logger.service.ts`](infrastructure/logger.service.ts), [`infrastructure/events/`](infrastructure/events/index.ts), [`infrastructure/messaging/`](infrastructure/messaging/command-sender.ts) | Containerul IoC Awilix, middleware-urile HTTP (CSRF, rate limit, headere securitate, validare `:id`, error handler global), caching, logging, Pub/Sub (`EventPublisher`, `ConsumerService`, `AuditService`, consumatori și subscriber fanout) și `CommandSender`. |
| **Worker Separat** | [`worker/inscriere-worker.ts`](worker/inscriere-worker.ts) | Proces Console separat care consumă comenzile `TrimiteEmailConfirmareInscriere` (`prefetch=1`, confirmare manuală `ack`/`nack` cu rutare spre DLQ). |
| **Interfețe (Contracte)** | [`interfaces/*.interface.ts`](interfaces/index.ts) | Contractele tipizate pentru servicii, accessori, cache, logger, sistemul de evenimente și RabbitMQ. |
| **Presentation Layer** | [`turneu.controller.ts`](turneu.controller.ts), [`turneu.api.controller.ts`](turneu.api.controller.ts), [`inscriere.controller.ts`](inscriere.controller.ts), [`inscriere.api.controller.ts`](inscriere.api.controller.ts), [`sponsor.controller.ts`](sponsor.controller.ts), [`notificare.controller.ts`](notificare.controller.ts) | Controllere subțiri (fără logică de business, fără access direct la DB și fără `try/catch` repetitiv) care delegă execuția către `Services`. |
| **Business Layer** | [`services/turneu.service.ts`](services/turneu.service.ts), [`services/inscriere.service.ts`](services/inscriere.service.ts), [`services/sponsor.service.ts`](services/sponsor.service.ts), [`services/notificare.service.ts`](services/notificare.service.ts) | Validarea regulilor de domeniu, maparea DTO/ViewModel, tranzacții, caching, publicarea evenimentelor și trimiterea comenzilor asincrone. |
| **Data Access Layer** | [`turneu.accessor.ts`](turneu.accessor.ts), [`inscriere.accessor.ts`](inscriere.accessor.ts), [`sponsor.accessor.ts`](sponsor.accessor.ts), [`notificare.accessor.ts`](notificare.accessor.ts) | Interogări Prisma tipizate, ordonate, cu filtrare `IsDeleted: false` și operații tranzacționale. |
| **Modele & DTO-uri** | [`turneu.model.ts`](turneu.model.ts), [`turneu.dto.ts`](turneu.dto.ts), [`inscriere.model.ts`](inscriere.model.ts), [`inscriere.dto.ts`](inscriere.dto.ts) | Structuri dedicate interfeței web (ViewModels) și contractelor API (DTOs). |
| **Views (UI)** | [`views/`](views/index.ejs), [`views/partials/`](views/partials/navbar.ejs), [`views/api-dashboard.ejs`](views/api-dashboard.ejs) | Șabloane EJS modulare cu Bootstrap 5 și dashboard API securizat împotriva XSS. |
| **Teste Automate** | [`tests/validation-and-cache.test.ts`](tests/validation-and-cache.test.ts), [`tests/services.test.ts`](tests/services.test.ts), [`tests/events-and-messaging.test.ts`](tests/events-and-messaging.test.ts), [`tests/app.integration.test.ts`](tests/app.integration.test.ts) | Suite de teste unitare și de integrare HTTP/PostgreSQL/PubSub/RabbitMQ (`node:test`). |

---

## 2. Implementare

### 2.1 Business Layer – explicat

Nivelul de servicii (`services/`) mediază integral interacțiunea dintre `Controllers` și `Accessors`:

1. **[`TurneuService`](services/turneu.service.ts)** (`implements ITurneuService`):
   - **Separare MVC vs. API:** `getAllViewModels()` / `getViewModelById()` returnează [`TurneuViewModel`](turneu.model.ts) (incluzând `EstePublic`), iar metodele API (`getAllApiDtos`, `getApiDtoById`, `createFromApi`, `updateFromApi`) returnează exclusiv [`TurneuApiDto`](turneu.dto.ts), ascunzând `IsDeleted` și `JocId`.
   - **Creare atomică cu notificare:** `createFromMvc` și `createFromApi` rezolvă dinamic `JocId` valid din DB și apelează `turneuAccessor.createWithNotification(...)` într-o tranzacție `prisma.$transaction`, garantând că turneul și notificarea asociată se salvează împreună.
   - **Protecția entităților șterse logic:** `updateFromMvc`, `updateFromApi` și `softDelete` verifică existența activă (`IsDeleted: false`) și aruncă `NotFoundError` (`404`) dacă turneul a fost șters.
   - **Invalidare coordonată a cache-ului:** Folosește helper-ul partajat [`getOrSetCache`](infrastructure/cache.helper.ts), iar la modificări invalidează cheile `turnee_*`, `inscrieri_*`, `notificari_*` și cheile individuale `turneu_*_<id>`.

2. **[`InscriereService`](services/inscriere.service.ts)** (`implements IInscriereService`):
   - `getAllForIndex()` agregă `Inscriere`, `Utilizator` și `Turneu` în `InscriereIndexViewModel` (marcând turneele șterse logic ca `(Arhivat)`).
   - `getCreateViewModel()` furnizează utilizatorii și doar turneele active (`IsDeleted: false`), mapând `TaxaStandardInscriere` în câmpul `Taxa` al `TurneuOption`.
   - `createInscriere(data)` validează `TurneuId` și `UtilizatorId`, verifică existența activă a turneului și preia **taxa oficială exclusiv din baza de date** (`turneu.TaxaStandardInscriere`), ignorând eventuale prețuri falsificate din client.

3. **[`SponsorService`](services/sponsor.service.ts)** și **[`NotificareService`](services/notificare.service.ts)**:
   - Unifică arhitectura astfel încât și rutele `/sponsori` și `/notificari` să beneficieze de validare strictă (`NumeSponsor`, `SumaOferita >= 0` inclusiv `0` sau `null`), caching și tratare unitară `NotFoundError`.

---

### 2.2 Librării suplimentare utilizate

#### Dependențe Backend (`package.json`)
| Pachet | Versiune | Rol în aplicație |
| :--- | :--- | :--- |
| `express` | `^5.3.0` | Framework HTTP MVC/API cu propagare nativă a erorilor asincrone. |
| `ejs` | `^7.0.2` | Motor de templating server-side cu auto-escaping (`<%= ... %>`) și suport partials. |
| `@prisma/client` | `^5.22.0` | Client ORM tipizat pentru PostgreSQL. |
| `awilix` | `^14.0.0` | Container IoC (Dependency Injection) cu suport `SINGLETON`, `SCOPED`, `TRANSIENT`. |
| `winston` | `^3.19.0` | Logging structurat pe niveluri (`fatal`, `error`, `warn`, `info`, `debug`, `trace`). |
| `winston-daily-rotate-file` | `^5.0.0` | Arhivare/rotație zilnică a fișierelor de log (`logs/log.YYYYMMDD.txt`, retenție `14d`). |
| `amqplib` | `^2.4.4` | Client AMQP 0-9-1 (RabbitMQ) cu tipuri TypeScript incluse pentru cozi durabile, DLX/DLQ și exchange-uri `fanout`. |

#### Unelte de Dezvoltare (`devDependencies`)
| Pachet | Versiune | Rol |
| :--- | :--- | :--- |
| `prisma` | `^5.22.0` | CLI pentru generarea clientului și gestionarea migrărilor SQL. |
| `typescript` | `^7.0.2` | Verificare statică strictă și compilare în `./dist`. |
| `tsx` / `ts-node` | `^4.23.15` / `^10.9.2` | Execuție directă TypeScript și rulare teste (`tsx --test`). |
| `@types/express`, `@types/node` | `^5.0.6`, `^26.6.5` | Definiții de tip TypeScript. |

#### Librării Frontend (CDN)
- **Bootstrap `5.3.3`** (CSS & JS Bundle), **Bootstrap Icons `1.11.3`**, **Google Fonts (`Inter`)**.

---

### 2.3 Secțiuni de cod sau abordări deosebite

1. **Container DI configurabil + Per-Request Scope ([`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts)):**
   ```typescript
   export const CURRENT_LIFETIME: LifetimeType = Lifetime.SCOPED;
   ```
   Permite comutarea duratei de viață a tuturor serviciilor între `SINGLETON`, `SCOPED` și `TRANSIENT`, izolând instanțele per cerere HTTP prin `container.createScope()` în `app.ts` și asigurând curățarea conexiunii `prisma.$disconnect()` la oprire (`ContainerConfigurer.dispose()`).

2. **Controllere subțiri cu middleware global de erori și validare `:id` ([`infrastructure/http.middleware.ts`](infrastructure/http.middleware.ts)):**
   Validarea parametrului `:id` (`app.param('id', validateIdParam)`) și gestionarea excepțiilor (`globalErrorHandler`) sunt centralizate, eliminând duplicarea din controllere.

3. **Protecție CSRF stateless (Double-Submit Cookie) & DOM XSS-safe (`api-dashboard.ejs`):**
   Formularele MVC includ automat tokenul `_csrf`, iar dashboard-ul API construiește nodurile DOM exclusiv cu `document.createElement` și `.textContent`, eliminând orice risc de injectare HTML.

4. **Tranzacții Prisma + Cache cu capacitate limitată:**
   Crearea turneului și generarea notificării se execută atomic în `prisma.$transaction`, iar `MemoryCacheService` verifică expirarea absolută, protejează împotriva JSON corupt și limitează dimensiunea maximă a cache-ului (`maxEntries`).

5. **Logger cu colorizare ANSI corectă și protecție la log injection ([`infrastructure/logger.service.ts`](infrastructure/logger.service.ts)):**
   Aplică colorizarea pe eticheta de nivel formatată (`paddedLevel`) fără a corupe secvențele de reset ANSI și elimină caracterele newline din mesajele logate.

---

## 3. Utilizare

### 3.1 Pașii de instalare

#### A. Instalare și configurare pentru programator (mediu de dezvoltare)

1. **Prerequisite:**
   - **Node.js** (v20 LTS sau mai nou — verificat pe `v24.22.1`) și **npm**
   - **PostgreSQL** (v15+) activ pe portul `5432`
   - **Docker Desktop** (pentru RabbitMQ pe porturile `5672` și `15672`)
   - **Git**

2. **Clonare și instalare dependențe:**
   ```powershell
   git clone https://github.com/GeorgianaCioltan/PPAW_proiect.git
   cd PPAW_proiect
   npm install
   ```

3. **Configurare variabile de mediu:**
   Copiază [`.env.example`](.env.example) în `.env` și completează parola bazei de date:
   ```env
   DATABASE_URL="postgresql://postgres:<parola>@localhost:5432/lab4_codefirst?schema=public"
   PORT=3000
   RABBITMQ_URL="amqp://guest:guest@localhost:5672"
   EVENT_PUBSUB_MODE="broker"
   ```

4. **Migrare bază de date, generare client Prisma și seed:**
   ```powershell
   npx prisma generate
   npx prisma migrate deploy
   node prisma/seed.js
   ```

5. **Pornire RabbitMQ, verificare și pornire aplicație + Worker:**
   ```powershell
   docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:management
   npm run typecheck
   npm test
   npm run dev
   # Într-un alt terminal (Worker asincron):
   npm run worker
   # Opțional, a doua instanță web pe portul 3001 (pentru testare Fanout):
   npm run dev:instance2
   ```
   *(Sau direct: `.\node_modules\.bin\tsx.cmd app.ts`.)* Serverul ascultă la `http://localhost:3000`.

---

#### B. Instalare și configurare la beneficiar (mediu de producție pe Windows Server / IIS)

Conform [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md), aplicația este livrată compilată în JavaScript (`dist/`) și găzduită pe **Microsoft IIS** cu **iisnode** (pentru `proiect-MVC-demo.com` și `proiect-api-demo.com`):

1. **Instalare componente pe serverul beneficiarului:**
   - **PostgreSQL** (15+) cu baza de date creată și migrările aplicate (`npx prisma migrate deploy`).
   - **Node.js** (v20 LTS+).
   - **IIS** activat din *Windows Features* + **iisnode** + **URL Rewrite Module 2.1** (sau **HttpPlatformHandler**).

2. **Compilare și pregătire pachet producție:**
   ```powershell
   npm install
   npx prisma generate
   npm run build
   ```
   Copiază pe server: `dist/`, `views/`, `prisma/`, `node_modules/`, `package.json` și fișierul `.env` configurat pentru baza de date de producție (pornire directă cu `node dist/app.js` prin `iisnode`, `app.ts` citind automat `process.env.PORT` și rezolvând corect calea `views/`).

3. **Configurare IIS:**
   - Creează `web.config` care direcționează cererile către `dist/app.js` prin modulul `iisnode`.
   - Creează Application Pool-uri cu `.NET CLR Version = No Managed Code`.
   - Configurează site-urile, variabilele de mediu (`DATABASE_URL`, `PORT`), binding-urile DNS (sau `C:\Windows\System32\drivers\etc\hosts` pentru demo local) și permisiunile NTFS (`Read & Execute` pe folderul aplicației + `Modify` pe `logs/` și `iisnode/`) pentru `IIS AppPool\<NumePool>`.

---

### 3.2 Mod de utilizare

După pornire (`http://localhost:3000` sau domeniul configurat în IIS):

1. **Turnee (`/turnee`):** listare turnee active cu status și vizibilitate (`Public` / `Privat`), adăugare (`/turnee/create` — generează automat o notificare), editare (`/turnee/edit/:id`), detalii (`/turnee/details/:id`) și ștergere logică cu confirmare (`/turnee/delete/:id`).
2. **Subscripții / Înscrieri (`/inscrieri`):** afișare înscrieri și creare înscriere nouă (`/inscrieri/create`) selectând utilizatorul și un turneu activ (taxa oficială este afișată live și validată pe server).
3. **Sponsori (`/sponsori`):** listare sponsori activi, adăugare (`/sponsori/create`) și dezactivare logică (`/sponsori/delete/:id`).
4. **Notificări (`/notificari`):** vizualizare notificări generate la crearea turneelor și ștergere fizică definitivă (`POST /notificari/delete/:id`).
5. **API Dashboard (`/api-dashboard`) & REST API (`/api/turnee`, `/api/inscrieri`):**
   - `GET /api/turnee` și `GET /api/turnee/:id` — returnează DTO-uri `TurneuApiDto` fără câmpuri interne.
   - `POST /api/turnee`, `PUT /api/turnee/:id`, `DELETE /api/turnee/:id` — creare, actualizare (cu publicare `TurneuActualizat`) și soft delete.
   - `GET /api/inscrieri`, `POST /api/inscrieri` — listare și creare înscriere cu trimitere comandă `TrimiteEmailConfirmareInscriere` în RabbitMQ.
6. **Worker, RabbitMQ & Loguri:** monitorizare în consolă, în `logs/log.txt` / `logs/audit.log` și în RabbitMQ Management UI (`http://localhost:15672`). Detaliile complete sunt în [`LAB13.md`](LAB13.md).

---

## 4. Bibliografie

1. Code Maze — *10 Things You Should Avoid in Your ASP.NET Core Controllers*: https://code-maze.com/ten-things-avoid-aspnetcore-controllers/
2. Express.js Documentation (v5): https://expressjs.com/
3. Prisma ORM Documentation: https://www.prisma.io/docs
4. Awilix — Dependency Injection for JavaScript/Node.js: https://github.com/jeffijoe/awilix
5. Winston & Winston Daily Rotate File: https://github.com/winstonjs/winston
6. EJS — Embedded JavaScript templating: https://ejs.co/
7. RabbitMQ Tutorials (.NET / AMQP Work Queues & Publish/Subscribe) & Dead Letter Exchanges: https://www.rabbitmq.com/docs/dlx
8. `amqplib` — AMQP 0-9-1 Client for Node.js: https://amqp-node.github.io/amqplib/
9. Ghid intern de deployment IIS: [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md)
10. Documentație Lab 13 (Pub/Sub & RabbitMQ): [`LAB13.md`](LAB13.md)
