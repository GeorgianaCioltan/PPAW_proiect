# Documentație Proiect PPAW — CLUTCH (Tournament Manager)

**Tema aleasă:** CLUTCH — Platformă de organizare a turneelor de jocuri video  
**Student:** Cioltan I. Georgiana (Grupa `3711a`)  
**Tehnologii utilizate:** Node.js, Express.js v5, TypeScript, PostgreSQL, Prisma ORM, EJS, Bootstrap 5, Awilix DI, Winston  
**Repository Git:** `https://github.com/GeorgianaCioltan/PPAW_proiect`

---

## 1. Proiectare

### 1.1 Paradigme utilizate

Proiectul **CLUTCH** combină mai multe paradigme arhitecturale și de dezvoltare studiate pe parcursul laboratoarelor PPAW:

1. **Arhitectură Multi-Tier (Layered Architecture)** *(Lab 2 & Lab 10)*:
   - **Presentation Layer:** Controllere Express (`*.controller.ts`, `turneu.api.controller.ts`) și șabloane server-side (`views/*.ejs`).
   - **Business Logic Layer:** Servicii dedicate (`services/turneu.service.ts`, `services/inscriere.service.ts`) care gestionează validarea, maparea DTO/ViewModel, orchestrarea notificărilor și strategia de caching.
   - **Data Access Layer:** Clase `Accessor` (`turneu.accessor.ts`, `inscriere.accesor.ts`, `sponsor.accessor.ts`, `notificare.accessor.ts`) responsabile exclusiv de operațiile CRUD cu baza de date prin Prisma.
   - **Infrastructure & Domain Models:** Containerul DI (`infrastructure/container.configurer.ts`), serviciul de cache (`infrastructure/memory-cache.service.ts`), sistemul de loguri (`infrastructure/logger.service.ts`), interfețe (`interfaces/`) și modele/DTO-uri (`*.model.ts`, `*.dto.ts`).
2. **MVC (Model–View–Controller)** *(Lab 5 & Lab 6)*:
   - Implementat pentru modulele web clasice (`/turnee`, `/inscrieri`, `/sponsori`, `/notificari`), folosind **EJS** ca motor de randare a view-urilor și clase dedicate de tip ViewModel (`TurneuViewModel`, `InscriereIndexViewModel`, `InscriereCreateViewModel`) care adaptează datele (inclusiv join-uri între tabele cu chei străine) pentru interfața utilizator.
3. **Web API RESTful + Front-End dinamic (`fetch()`)** *(Lab 7 & Lab 8)*:
   - Expunere de endpoint-uri JSON la `/api/turnee` (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`) decuplate de schema bazei de date prin **DTO-uri** (`TurneuApiDto`, `CreateTurneuDto`, `UpdateTurneuDto`).
   - Consumator Front-End dedicat la `/api-dashboard` (`views/api-dashboard.ejs`) care execută operații CRUD asincrone prin `fetch()` fără reîncărcarea paginii.
4. **ORM Code First** *(Lab 4)*:
   - Modelele de date și relațiile sunt definite declarativ în [`prisma/schema.prisma`](prisma/schema.prisma), iar baza de date PostgreSQL este creată și actualizată incremental prin **migrări SQL versionate** în `prisma/migrations/` (spre deosebire de abordarea *ORM Database First / Schema First* din Lab 3, unde structura SQL existentă generează clasele prin introspecție).
5. **Soft Delete vs. Hard Delete** *(Lab 9)*:
   - **Soft Delete (`IsDeleted = true`)** aplicat entităților referențiate de alte tabele sau cu valoare istorică/financiară (`Turneu`, `Sponsor`), omițându-le din interogările standard `getAll` și `getById`.
   - **Hard Delete** (ștergere fizică) aplicat entităților independente fără dependențe externe (`Notificare`).
6. **Dependency Injection (IoC) & Inversion of Control** *(Lab 10)*:
   - Decuplarea modulelor prin interfețe (`ITurneuService`, `IInscriereService`, `ITurneuAccessor`, `IInscriereAccessor`, `ISponsorAccessor`, `INotificareAccessor`, `ICache`, `ILogger`) și injectarea dependențelor prin constructor folosind containerul `awilix`, cu durate de viață configurabile (`SINGLETON`, `SCOPED`, `TRANSIENT`).
7. **In-Memory Caching & Structured Logging** *(Lab 11)*:
   - Cache în memorie (`MemoryCacheService`) la nivel de Business Layer cu TTL configurabil și invalidare la modificări, respectiv logging multi-transport cu `winston` și rotație zilnică a fișierelor.

---

### 1.2 De ce au fost alese aceste paradigme și tehnologii?

| Alegere tehnică | Motivație și avantaje pentru platforma CLUTCH |
| :--- | :--- |
| **Node.js + Express.js v5 + TypeScript** | Permite utilizarea aceluiași ecosistem JavaScript/TypeScript pe server și în client, timp redus de dezvoltare pentru rute MVC și JSON API, iar TypeScript oferă contracte clare prin interfețe (`interfaces/`). |
| **PostgreSQL + Prisma ORM (Code First)** | O platformă de turnee are relații puternice între entități (`Utilizator`, `Echipa`, `Turneu`, `Meci`, `Inscriere`, `Factura`, `FeedbackComportament`). Prisma oferă o sursă unică de adevăr (`schema.prisma`), migrări automate reproductibile și prevenirea SQL Injection prin interogări parametrizate. Abordarea **Code First** a fost preferată față de *Database First* deoarece schema aplicației a evoluat iterativ de la un laborator la altul (adăugare `Sponsor`, `Notificare`, `IsDeleted`). |
| **MVC (EJS) + REST API (hibrid)** | MVC cu EJS oferă generare rapidă pe server a formularelor și tabelelor administrative, în timp ce Web API-ul (`/api/turnee`) permite integrarea cu interfețe moderne bazate pe `fetch()` (`/api-dashboard`), aplicații mobile sau clienți externi (Postman). |
| **DTO-uri și ViewModel-uri separate** | Previn expunerea câmpurilor interne ale bazei de date (*Information Hiding*, ex. `IsDeleted`, `JocId`) și protejează împotriva modificărilor neautorizate (*Over-Posting / Mass Assignment*). |
| **Soft Delete pe `Turneu` și `Sponsor`** | Ștergerea fizică a unui turneu ar invalida înscrierile, meciurile, feedback-urile și facturile asociate; ștergerea fizică a unui sponsor ar pierde evidența sumelor oferite. |
| **Awilix DI + Business Layer** | Elimină instanțierile directe cu `new`, izolează logica de business de HTTP (`req`/`res`) și de ORM, permițând schimbarea implementării sau a duratei de viață (`SINGLETON`/`SCOPED`/`TRANSIENT`) dintr-un singur punct (`ContainerConfigurer`). |
| **MemoryCache + Winston** | Reduce interogările repetate către PostgreSQL pentru listările frecvente (`/turnee`, `/inscrieri`, `/api/turnee`) și asigură trasabilitatea erorilor și a operațiilor în fișiere zilnice (`logs/log.YYYYMMDD.txt`). |

---

### 1.3 Arhitectura aplicației

Aplicația este organizată modular astfel încât fiecare strat să comunice doar cu stratul adiacent (cu excepția modulelor `Sponsor` și `Notificare`, care comunică direct cu stratul de acces la date):

```mermaid
flowchart TD
    Client["Browser / Postman / API Dashboard (fetch)"] --> App["app.ts (Express v5 + Middleware Per-Request Scope)"]

    App -->|"MVC /turnee"| TC["TurneuController"]
    App -->|"API /api/turnee"| TAC["TurneuApiController"]
    App -->|"MVC /inscrieri"| IC["InscriereController"]
    App -->|"MVC /sponsori"| SC["SponsorController"]
    App -->|"MVC /notificari"| NC["NotificareController"]

    TC --> TS["TurneuService (Business Layer)"]
    TAC --> TS
    IC --> IS["InscriereService (Business Layer)"]

    TS --> Cache["MemoryCacheService (ICache - Singleton)"]
    IS --> Cache

    TS --> TA["TurneuAccessor"]
    TS --> NA["NotificareAccessor"]
    IS --> IA["InscriereAccessor"]
    SC --> SA["SponsorAccessor"]
    NC --> NA

    TA --> Prisma["PrismaClient (Singleton)"]
    IA --> Prisma
    SA --> Prisma
    NA --> Prisma
    Prisma --> DB[("PostgreSQL (lab4_codefirst)")]

    TC -.->|"render"| Views["views/*.ejs (EJS + Bootstrap 5)"]
    IC -.->|"render"| Views
    SC -.->|"render"| Views
    NC -.->|"render"| Views
    App -.->|"render /api-dashboard"| Views

    DI["ContainerConfigurer (Awilix IoC)"] -.->|"configurează & injectează"| App
    Logger["LogManager (Winston + DailyRotateFile)"] -.->|"scrie în consolă & logs/"| Logs["logs/log.txt & log.YYYYMMDD.txt"]
```

#### Rolul modulelor și interacțiunea dintre ele

| Modul / Director | Fișiere reprezentative | Rol în arhitectură |
| :--- | :--- | :--- |
| **Entry Point & Routing** | [`app.ts`](app.ts) | Inițializează Express, configurează containerul DI, creează câte un `scope` Awilix per cerere HTTP, mapează rutele MVC și API și pornește serverul pe portul `3000`. |
| **Infrastructură** | [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts), [`infrastructure/memory-cache.service.ts`](infrastructure/memory-cache.service.ts), [`infrastructure/logger.service.ts`](infrastructure/logger.service.ts) | Configurează containerul IoC (`awilix`), implementează cache-ul în memorie (`ICache`) și sistemul de logging (`ILogger` peste Winston). |
| **Interfețe (Contracte)** | [`interfaces/*.interface.ts`](interfaces/index.ts) | Definesc contractele dintre straturi (`ITurneuService`, `IInscriereService`, `ITurneuAccessor`, `IInscriereAccessor`, `ISponsorAccessor`, `INotificareAccessor`, `ICache`, `ILogger`). |
| **Presentation Layer** | [`turneu.controller.ts`](turneu.controller.ts), [`turneu.api.controller.ts`](turneu.api.controller.ts), [`inscriere.controller.ts`](inscriere.controller.ts), [`sponsor.controller.ts`](sponsor.controller.ts), [`notificare.controller.ts`](notificare.controller.ts) | Primesc cererile HTTP, extrag parametrii/corpul (`req.params`, `req.body`), apelează serviciile (sau accessorii la sponsori/notificări) și returnează view-uri EJS sau răspunsuri JSON. |
| **Business Layer** | [`services/turneu.service.ts`](services/turneu.service.ts), [`services/inscriere.service.ts`](services/inscriere.service.ts) | Conțin logica de business, transformarea entităților în ViewModel/DTO, orchestrarea notificărilor, gestionarea cache-ului și invalidarea acestuia. |
| **Data Access Layer** | [`turneu.accessor.ts`](turneu.accessor.ts), [`inscriere.accesor.ts`](inscriere.accesor.ts), [`sponsor.accessor.ts`](sponsor.accessor.ts), [`notificare.accessor.ts`](notificare.accessor.ts) | Încapsulează interogările Prisma către PostgreSQL (`findMany`, `findFirst`, `create`, `update`, `delete`), inclusiv filtrarea `IsDeleted: false`. |
| **Modele & DTO-uri** | [`turneu.model.ts`](turneu.model.ts), [`turneu.dto.ts`](turneu.dto.ts), [`inscriere.model.ts`](inscriere.model.ts), [`inscriere.dto.ts`](inscriere.dto.ts) | Structuri pentru afișarea în view-uri (ViewModels) și contracte de intrare/ieșire API (DTO). |
| **Views (UI)** | [`views/`](views/index.ejs) | 12 șabloane EJS stilizate cu Bootstrap 5, inclusiv dashboard-ul API bazat pe `fetch()` ([`views/api-dashboard.ejs`](views/api-dashboard.ejs)). |
| **Persistență & Migrări** | [`prisma/schema.prisma`](prisma/schema.prisma), `prisma/migrations/`, [`prisma/seed.js`](prisma/seed.js) | Definirea celor 13 tabele relaționale, istoricul modificărilor SQL și scriptul de populare inițială. |

---

## 2. Implementare

### 2.1 Business Layer – explicat

Nivelul de servicii (`services/`) reprezintă nucleul logic al aplicației și izolează controllerele de detaliile stocării în PostgreSQL. În proiect sunt implementate două servicii principale:

1. **[`TurneuService`](services/turneu.service.ts)** (`implements ITurneuService`):
   - Primește prin constructor `ITurneuAccessor`, `INotificareAccessor` și `ICache`.
   - Generează un `instanceId` aleatoriu la instanțiere pentru a evidenția în loguri comportamentul ciclurilor de viață DI (`SINGLETON`, `SCOPED`, `TRANSIENT`).
   - **Separarea reprezentărilor (MVC vs. API):**
     - Pentru MVC (`getAllViewModels`, `getViewModelById`, `getRawById`), mapează datele din DB în [`TurneuViewModel`](turneu.model.ts) sau livrează datele brute necesare populării formularului de editare.
     - Pentru API (`getAllApiDtos`, `getApiDtoById`), transformă entitățile în [`TurneuApiDto`](turneu.dto.ts#L10-L23), formatând câmpurile (`nume_complet`, `taxa_formatata`) și ascunzând câmpurile interne (`IsDeleted`, `JocId`).
   - **Orchestrare cross-entitate:** La crearea unui turneu (`createFromMvc` și `createFromApi`), serviciul salvează turneul prin `turneuAccessor.addEntity(...)` și declanșează automat crearea unei notificări informative prin `notificareAccessor.addNotificare(...)`.
   - **Soft Delete cu verificare:** `softDelete(id)` verifică mai întâi dacă turneul există și nu este deja șters (`getById(id)`), apoi marchează `IsDeleted = true`.
   - **Managementul Cache-ului:** Citirile trec prin metoda privată `getOrSetCache<T>(key, fetcher)` (chei: `turnee_viewmodels_all`, `turneu_viewmodel_<id>`, `turneu_raw_<id>`, `turnee_apidtos_all`, `turneu_apidto_<id>`). La orice operație de scriere (`create*`, `update*`, `softDelete`), `invalidateTurneuCache(id)` șterge atât cheile de turnee (`turnee_*` și cheile individuale), cât și prefixul `inscrieri_*` (deoarece lista și dropdown-ul de înscrieri depind de numele și taxele turneelor).

2. **[`InscriereService`](services/inscriere.service.ts)** (`implements IInscriereService`):
   - Primește `IInscriereAccessor` și `ICache`.
   - `getAllForIndex()` agregă date din 3 tabele (`Inscriere` + `Utilizator` + `Turneu`) într-un [`InscriereIndexViewModel`](inscriere.model.ts#L2-L16) cu caching pe cheia `inscrieri_all`.
   - `getCreateViewModel()` pregătește opțiunile pentru dropdown-urile formularului de înscriere (`UtilizatoriDisponibili`, `TurneeDisponibile`) în [`InscriereCreateViewModel`](inscriere.model.ts#L20-L28), stocate în cache sub `inscrieri_create_options`.
   - `createInscriere(data)` procesează inputul formularului, salvează înscrierea cu status implicit `'Neplatit'` și invalidează cheile `inscrieri_*`.

> **Notă de implementare:** Entitățile `Sponsor` și `Notificare` sunt gestionate direct de [`SponsorController`](sponsor.controller.ts) și [`NotificareController`](notificare.controller.ts) prin `ISponsorAccessor` și `INotificareAccessor`, fără un serviciu dedicat.

---

### 2.2 Librării suplimentare utilizate

Conform [`package.json`](package.json) și șabloanelor din `views/`, aplicația utilizează următoarele biblioteci suplimentare:

#### Dependențe Backend (npm `dependencies`)
| Pachet | Versiune (`package.json`) | Rol în aplicație |
| :--- | :--- | :--- |
| `express` | `^5.3.0` | Framework HTTP pentru rutare MVC și API, parsare body (`express.urlencoded`, `express.json`) și middleware DI scope. |
| `ejs` | `^7.0.2` | Motor de templating server-side pentru randarea dinamică a paginilor HTML (`views/*.ejs`). |
| `@prisma/client` | `^5.22.0` | Client ORM generat pe baza `prisma/schema.prisma` pentru interogarea bazei de date PostgreSQL. |
| `awilix` | `^14.0.0` | Container IoC (Dependency Injection) care gestionează instanțierea și durata de viață a serviciilor, accessorilor și controllerelor. |
| `winston` | `^3.19.0` | Librărie de logging structurat cu niveluri personalizate (`fatal`, `error`, `warn`, `info`, `debug`, `trace`) și transporturi multiple (consolă + fișier). |
| `winston-daily-rotate-file` | `^5.0.0` | Transport Winston pentru arhivarea/rotația zilnică automată a logurilor (`logs/log.YYYYMMDD.txt`, retenție `14d`). |

#### Unelte de Dezvoltare (npm `devDependencies`)
| Pachet | Versiune (`package.json`) | Rol în aplicație |
| :--- | :--- | :--- |
| `prisma` | `^5.22.0` | CLI Prisma pentru generarea clientului ORM, crearea și aplicarea migrărilor SQL. |
| `tsx` | `^4.23.15` | Executor TypeScript rapid (bazat pe esbuild) folosit pentru rularea directă `npx tsx app.ts`. |
| `ts-node` | `^10.9.2` | Alternativă pentru rularea scripturilor TypeScript. |
| `typescript` | `^7.0.2` | Compilatorul și verificatorul de tipuri TypeScript. |
| `@types/express`, `@types/node` | `^5.0.6`, `^26.6.5` | Definiții de tip TypeScript pentru API-urile Express și Node.js. |

#### Librării Frontend (CDN)
- **Bootstrap `5.3.3`** (CSS & JS Bundle): sistem de grid, tabele, carduri, modale și formulare responsive.
- **Bootstrap Icons `1.11.3`**: iconografie folosită în barele de navigare, butoane și tabele.
- **Google Fonts (`Inter`)**: font principal pentru interfața web.

---

### 2.3 Secțiuni de cod sau abordări deosebite

1. **Container IoC cu per-request Scope și Lifetime comutabil (`infrastructure/container.configurer.ts` & `app.ts`):**
   Durata de viață a serviciilor poate fi comutată dintr-o singură constantă (`CURRENT_LIFETIME`), iar fiecare cerere HTTP își creează propriul scope Awilix astfel încât serviciile `SCOPED` și controllerele să fie izolate per request, în timp ce `PrismaClient`, `MemoryCacheService` și `Accessor`-ii rămân `SINGLETON`:
   ```typescript
   // infrastructure/container.configurer.ts
   export const CURRENT_LIFETIME = Lifetime.SCOPED;

   container.register({
     prisma: asValue(new PrismaClient()),
     cacheTime: asValue(60),
     cacheManager: asClass(MemoryCacheService).singleton()
   });
   container.register({
     turneuService: asClass(TurneuService).setLifetime(serviceLifetime),
     inscriereService: asClass(InscriereService).setLifetime(serviceLifetime)
   });
   ```
   ```typescript
   // app.ts
   app.use((req, res, next) => {
       (req as any).scope = container.createScope();
       next();
   });
   ```

2. **Information Hiding prin DTO la nivel de Service (`turneu.dto.ts`):**
   `TurneuApiDto` reformatează datele și elimină câmpurile interne de infrastructură/securitate (`IsDeleted`, `JocId`) înainte ca răspunsul să ajungă la controller.

3. **MemoryCache cu store static partajat, TTL absolut și invalidare pe pattern (`infrastructure/memory-cache.service.ts`):**
   Stochează valorile serializate JSON (evitând modificarea accidentală prin referință a obiectelor din cache), verifică expirarea la citire (`Date.now() > entry.absoluteExpiration`) și oferă metoda `removeByPattern(prefix)` pentru a invalida simultan toate listele dependente (`turnee_*` și `inscrieri_*`) la orice modificare.

4. **Logger inspirat din NLog (`LogManager.getCurrentClassLogger`) peste Winston (`infrastructure/logger.service.ts`):**
   Oferă o API familiară orientată pe clasă (`LogManager.getCurrentClassLogger('TurneuService')`), scriind simultan în consolă (de la `debug` în sus), în fișierul curent `logs/log.txt` și în arhive zilnice `logs/log.YYYYMMDD.txt` (de la `trace` în sus).

5. **Dashboard API interactiv fără reload (`views/api-dashboard.ejs`):**
   Implementează un client JavaScript complet cu `fetch()` (listare `GET`, căutare `GET /:id`, creare în modal `POST`, editare inline și în modal `PUT`), spinner de încărcare și notificări de tip toast.

---

## 3. Utilizare

### 3.1 Pașii de instalare

#### A. Instalare și configurare pentru programator (mediu de dezvoltare)

1. **Prerequisite pe stația de lucru:**
   - **Node.js** (v20 LTS sau mai nou) și **npm**
   - **PostgreSQL** (v15+) pornit pe portul `5432`
   - **Git**

2. **Clonarea proiectului și instalarea dependențelor:**
   ```powershell
   git clone https://github.com/GeorgianaCioltan/PPAW_proiect.git
   cd PPAW_proiect
   npm install
   ```

3. **Configurarea conexiunii la baza de date:**
   - Creează/verifică fișierul `.env` din rădăcina proiectului cu string-ul de conectare PostgreSQL:
     ```env
     DATABASE_URL="postgresql://postgres:<parola>@localhost:5432/lab4_codefirst?schema=public"
     ```
   - *(Observație tehnică din starea curentă a codului: în `prisma/schema.prisma`, proprietatea `url` este momentan hardcodată; dacă folosești alt user/parolă/port, actualizează `url` sau înlocuiește-l cu `env("DATABASE_URL")`.)*

4. **Crearea bazei de date, aplicarea migrărilor și popularea cu date inițiale:**
   ```powershell
   npx prisma generate
   npx prisma migrate deploy
   node prisma/seed.js
   ```
   *(Opțional, în dezvoltare, pentru migrări noi: `npx prisma migrate dev`.)*

5. **Pornirea aplicației în modul de dezvoltare:**
   ```powershell
   npx tsx app.ts
   ```
   Serverul va porni la adresa `http://localhost:3000`.

---

#### B. Instalare și configurare la beneficiar (mediu de producție pe Windows Server / IIS)

Conform ghidului de publicare din [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md), configurarea pe serverul beneficiarului urmărește expunerea aplicației prin **Microsoft IIS** și **iisnode** (pentru site-ul MVC `proiect-MVC-demo.com` și site-ul WebAPI `proiect-api-demo.com`), fără a lăsa un terminal de dezvoltare deschis:

1. **Instalare componente server:**
   - **PostgreSQL** (15+) cu baza de date `lab4_codefirst` creată și migrările aplicate (`npx prisma migrate deploy`).
   - **Node.js** (v20 LTS+).
   - **IIS (Internet Information Services)** activat din *Windows Features* (incluzând *Web Management Tools* și *Application Development Features*).
   - **iisnode** (modulul IIS pentru procese Node.js) și **URL Rewrite Module 2.1** (sau alternativa **HttpPlatformHandler**).

2. **Pregătirea artefactelor de producție (compilare):**
   - Copiază codul sursă sau construiește pachetul compilat JavaScript în folderul `dist/`:
     > **Notă din auditul codului:** În starea curentă, înainte de compilarea cu `npx tsc --outDir ./dist`, trebuie corectată opțiunea eliminată `"moduleResolution": "node10"` din `tsconfig.json` și tipul `LifetimeType` în `infrastructure/container.configurer.ts`, iar `app.ts` trebuie să citească `process.env.PORT || 3000` (în prezent este hardcodat `3000`).
   - Instalează dependențele de producție (`npm install --omit=dev`), rulează `npx prisma generate`, și copiază alături de `dist/`: `views/`, `prisma/`, `node_modules/`, `package.json` și `.env`.

3. **Configurare IIS (`web.config`, Site-uri și Application Pools):**
   - Creează fișierul `web.config` cu handler-ul `iisnode` către `dist/app.js` și reguli `URL Rewrite` care redirecționează cererile către procesul Node.js.
   - Creează câte un **Application Pool** dedicat cu `.NET CLR Version = No Managed Code` (Node.js nu necesită CLR) și `StartMode = AlwaysRunning` (opțional, pentru a evita oprirea la inactivitate).
   - Creează site-urile în IIS Manager legate la directoarele aplicației și setează hostnames / binding-urile pe portul `80` (sau `443` cu certificat SSL în producție reală; pentru testare locală la beneficiar, maparea `127.0.0.1 proiect-MVC-demo.com` și `127.0.0.1 proiect-api-demo.com` se face în `C:\Windows\System32\drivers\etc\hosts`).

4. **Securitate și permisiuni la beneficiar:**
   - Configurează variabilele de mediu sensibile (`DATABASE_URL`, `PORT`) în `.env` protejat sau direct în setările IIS Application Pool.
   - Acordă permisiuni NTFS **Read & Execute** pe directorul aplicației și **Modify/Write** pe directoarele `logs/` și `iisnode/` pentru identitatea Application Pool-ului (`IIS AppPool\<NumePool>`).
   - Verifică pornirea site-urilor prin accesarea `http://proiect-MVC-demo.com/turnee` și `http://proiect-api-demo.com/api/turnee`.

---

### 3.2 Mod de utilizare

După pornirea serverului (`http://localhost:3000` în dezvoltare sau pe hostname-ul configurat în IIS), utilizatorul are acces la următoarele module:

1. **Gestionare Turnee (MVC):**
   - Accesează `/` sau `/turnee` pentru lista turneelor active.
   - Apasă **Adaugă Turneu Nou** (`/turnee/create`) pentru a crea un turneu (`NumeTurneu`, `TaxaStandardInscriere`, `Status`). La salvare, sistemul generează automat o notificare în panoul `/notificari`.
   - Folosește butoanele **Edit** (`/turnee/edit/:id`), **Details** (`/turnee/details/:id`) și **Delete** (`/turnee/delete/:id` — marchează `IsDeleted = true` cu pagină de confirmare, păstrând istoricul în DB).

2. **Administrare Subscripții / Înscrieri (MVC Complex):**
   - Accesează `/inscrieri` pentru a vedea lista utilizatorilor înscriși la turnee, taxa finală și statusul plății.
   - Accesează `/inscrieri/create` pentru a înscrie un utilizator existent într-un turneu selectat din dropdown.

3. **Gestionare Sponsori (MVC + Soft Delete):**
   - Accesează `/sponsori` pentru lista sponsorilor activi și sumele oferite.
   - Adaugă un sponsor nou prin `/sponsori/create` sau dezactivează-l logic prin `/sponsori/delete/:id` (istoricul financiar rămâne salvat în DB).

4. **Panou Notificări (MVC + Hard Delete):**
   - Accesează `/notificari` pentru a vizualiza notificările generate automat la crearea turneelor.
   - Apasă **Șterge** (`POST /notificari/delete/:id`) pentru eliminarea fizică a notificării din baza de date.

5. **API Dashboard & Endpoint-uri REST:**
   - Accesează `/api-dashboard` pentru a testa vizual operațiile REST (`GET`, `GET /:id`, `POST`, `PUT`) prin `fetch()`, cu actualizare live a tabelului și notificări toast.
   - Endpoint-urile REST pot fi apelate și din Postman / `curl`:
     - `GET /api/turnee` — listă DTO turnee active
     - `GET /api/turnee/:id` — detalii DTO turneu
     - `POST /api/turnee` — creare turneu (JSON body: `NumeTurneu`, `TaxaStandardInscriere`, `Status`, opțional `JocId`)
     - `PUT /api/turnee/:id` — actualizare turneu
     - `DELETE /api/turnee/:id` — ștergere logică (`IsDeleted = true`)

6. **Monitorizare și Diagnosticare (Loguri):**
   - Evenimentele de sistem, hit-urile/miss-urile de cache (`CACHE HIT` / `CACHE MISS`), invalidările și erorile sunt afișate în consolă și salvate automat în `logs/log.txt` și `logs/log.YYYYMMDD.txt`.

---

## 4. Bibliografie

1. Code Maze — *10 Things You Should Avoid in Your ASP.NET Core Controllers*: https://code-maze.com/ten-things-avoid-aspnetcore-controllers/
2. Express.js Documentation (v5): https://expressjs.com/
3. Prisma ORM Documentation (Schema, Migrations, Client): https://www.prisma.io/docs
4. Awilix — Dependency Injection for JavaScript/Node.js: https://github.com/jeffijoe/awilix
5. Winston & Winston Daily Rotate File: https://github.com/winstonjs/winston
6. EJS — Embedded JavaScript templating: https://ejs.co/
7. Ghid intern de deployment IIS din proiect: [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md)
