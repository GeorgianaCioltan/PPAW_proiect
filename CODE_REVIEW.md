# Code Review — CLUTCH (Tournament Manager / `ppaw_proiect`)

**Laborator 12 — Obiectiv 1: Code Review**  
**Proiect:** CLUTCH — Platformă de Organizare a Turneelor de Jocuri Video  
**Autor proiect:** Cioltan I. Georgiana (Grupa 3711a)  
**Repository Git:** `https://github.com/GeorgianaCioltan/PPAW_proiect`  
**Data analizei:** 11 decembrie 2026  
**Stivă tehnică:** Node.js, Express.js v5, TypeScript 7, PostgreSQL, Prisma ORM 5, EJS, Bootstrap 5, Awilix DI, Winston

---

## Rezumat Executiv

Acest document acoperă etapa de **Code Review (auto-verificare a dezvoltatorului)** conform cerințelor din **Laboratorul 12**, incluzând:
1. **Etapa 1 — Prezentarea funcționalităților implementate până la Laboratorul 12**;
2. **Auditul controlerelor** față de conceptele de curs/laborator și referința bibliografică [1] (*Code Maze — „10 Things You Should Avoid in Your ASP.NET Core Controllers”*, adaptată la Express/TypeScript);
3. **Analiza detaliată a codului sursă** pe dimensiuni: securitate, corectitudine funcțională, build/configurare, arhitectură/caching/logging, frontend și testabilitate.

### Sumar pe Severitate

| Severitate | Nr. constatări | Zone principale afectate |
| :--- | :---: | :--- |
| **Critic** | 2 | Credențiale DB în Git, manipulare taxă din client |
| **Ridicat** | 6 | Stored/DOM XSS, build `tsc` rupt, leak DTO pe API, bug dropdown înscrieri, update pe entități șterse, lipsă auth/CSRF |
| **Mediu** | 8 | Validare `id` (`NaN`), inconsistențe status/`EstePublic`, lipsă tranzacții DB, bypass Service layer, limitări cache/DI, corupere ANSI în logger |
| **Scăzut** | 5 | Duplicare masivă în view-uri EJS, fișiere moarte/nefolosite, typo în nume fișier, lipsă teste automate |

---

## 1. Etapa 1 — Funcționalități Implementate până la Laboratorul 12

Aplicația a evoluat incremental pe parcursul laboratoarelor PPAW 1–11:

- **Lab 1–4 (Proiectare, Multi-Tier, ORM Code First):** Modelarea bazei de date relaționale în PostgreSQL prin Prisma Schema (`13` modele: `Utilizator`, `Joc`, `Turneu`, `Echipa`, `MembruEchipa`, `Meci`, `Inscriere`, `Discount`, `Factura`, `FeedbackComportament`, `MesajDirect`, `Sponsor`, `Notificare`), cu migrări SQL versionate și strat de acces la date (`*.accessor.ts`).
- **Lab 5–6 (MVC & MVC Complex):** Interfață web server-side EJS pentru gestionarea turneelor (`/turnee` — listare, creare, editare, detalii) cu `TurneuViewModel`, precum și a înscrierilor (`/inscrieri`, `/inscrieri/create`) folosind ViewModel-uri agregate peste relații cu chei străine (`InscriereIndexViewModel`, `InscriereCreateViewModel`).
- **Lab 7–8 (Web API & Front-End `fetch()`):** API REST pe `/api/turnee` (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`) cu `TurneuApiDto` și interfață interactivă fără reîncărcare de pagină la `/api-dashboard` (`views/api-dashboard.ejs`). Pregătire ghid de publicare pe IIS ([`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md)).
- **Lab 9 (Hard Delete vs Soft Delete):**
  - **Soft Delete** (`IsDeleted = true`) pentru `Turneu` (MVC `/turnee/delete/:id` + API `DELETE /api/turnee/:id`) și `Sponsor` (`/sponsori/delete/:id`), filtrând entitățile șterse din `getAll` și `getById`.
  - **Hard Delete** (ștergere fizică) pentru `Notificare` (`/notificari`, `/notificari/delete/:id`), notificările fiind generate automat la adăugarea unui turneu.
- **Lab 10 (Business Layer, DTO Security & Dependency Injection):** Introducerea stratului `services/` (`TurneuService`, `InscriereService`), a interfețelor (`interfaces/`), a DTO-urilor pentru filtrare/securitate și a containerului IoC `awilix` cu durate de viață configurabile (`SINGLETON`, `SCOPED`, `TRANSIENT`) și middleware de per-request scope în `app.ts`.
- **Lab 11 (MemoryCache & Logging):** Implementarea `MemoryCacheService` (`ICache`) integrat în `TurneuService` și `InscriereService` (cu expirare absolută și invalidare la `add`/`update`/`softDelete`) și a sistemului `LogManager` cu `winston` + `winston-daily-rotate-file` (`logs/log.txt` și `logs/log.YYYYMMDD.txt`).

---

## 2. Auditul Controlerelor (Referința [1] Code Maze + Principii PPAW)

Evaluarea celor 5 controllere din aplicație ([`turneu.controller.ts`](turneu.controller.ts), [`turneu.api.controller.ts`](turneu.api.controller.ts), [`inscriere.controller.ts`](inscriere.controller.ts), [`sponsor.controller.ts`](sponsor.controller.ts), [`notificare.controller.ts`](notificare.controller.ts)) conform celor 10 anti-pattern-uri din articolul *„10 Things You Should Avoid in Your ASP.NET Core Controllers”*:

| # | Regula din Referința [1] | Status în proiect | Constatare concretă în cod |
| :---: | :--- | :---: | :--- |
| 1 | **Fără Business Logic în controllere** | Parțial | `TurneuController`, `TurneuApiController` și `InscriereController` delegă logica în `Services`. În schimb, [`sponsor.controller.ts`](sponsor.controller.ts#L42-L50) face parsare/validare direct în `createPost` fără un `SponsorService`. |
| 2 | **Fără Data Access Logic în controllere** | Parțial | Controllerele de turnee și înscrieri nu ating `Accessor`-ii sau `PrismaClient`. Totuși, `SponsorController` și `NotificareController` injectează direct `ISponsorAccessor` și `INotificareAccessor`. |
| 3 | **Fără Manual Model Mapping în controllere** | Parțial | Maparea către ViewModel-uri și `TurneuApiDto` se face în `Services` (bine). Însă pe `POST` și `PUT`, `TurneuApiController` returnează direct entitatea brută Prisma primită de la serviciu, fără mapare la `TurneuApiDto`. |
| 4 | **Fără Exception Handling Clutter (`try/catch` repetitiv)** | Neîndeplinit | Toate cele 5 controllere repetă blocuri `try { ... } catch` în fiecare metodă asincronă, în locul unui middleware global Express `(err, req, res, next)`. În plus, `deletePost` și `softDelete` maschează erori `500` sub `404`. |
| 5 | **Fără Repetitive Logic** | Neîndeplinit | `const id = parseInt(req.params.id as string);` și verificarea `if (!entitate) return 404` sunt duplicate în peste 10 acțiuni, fără middleware de validare pentru `:id`. |
| 6 | **Fără Manual Authorization Checks / Autorizare lipsă** | Neîndeplinit | Nu există niciun mecanism declarativ (middleware de autentificare/RBAC); toate rutele de creare, editare și ștergere sunt publice. |
| 7 | **Fără Tight Coupling (`new` în controllere)** | Îndeplinit | Toate controllerele folosesc **Constructor Injection** bazat pe interfețe, rezolvate per-request prin `awilix` (`resolveController`). (Există doar un fallback cu `as any` în constructori.) |
| 8 | **Fără God / „Fat” Controllers** | Îndeplinit | Responsabilitățile sunt separate pe controllere mici (44–133 linii fiecare): MVC Turnee, API Turnee, Înscrieri, Sponsori, Notificări. |
| 9 | **Fără Hardcoded Routing / Magic Strings** | Parțial | Rutele sunt grupate în [`app.ts`](app.ts#L39-L82), dar numele serviciilor în `resolveController(req, '...')` și cheile de cache sunt string-uri hardcodate, iar în view-uri apar URL-uri scrise manual (inclusiv ruta greșită `/sponsori/notificari`). |
| 10 | **Fără blocarea programării asincrone** | Îndeplinit | Toate controllerele folosesc `async`/`await` consecvent pe operațiile I/O cu baza de date. |

---

## 3. Constatări de Securitate (Critic & Ridicat)

### [CRITIC-1] Credențiale de bază de date hardcodate în `prisma/schema.prisma`
- **Locație:** [`prisma/schema.prisma`](prisma/schema.prisma#L5-L8)
- **Descriere:** URL-ul complet de conectare la PostgreSQL, inclusiv parola în clar, este scris direct în `schema.prisma`, fișier versionat în Git, deși `.env` este exclus în `.gitignore`:
  ```prisma
  datasource db {
    provider = "postgresql"
    url      = "postgresql://postgres:Student336525@localhost:5432/lab4_codefirst?schema=public"
  }
  ```
- **Impact:** Expunerea credențialelor în istoricul Git și imposibilitatea de a configura conexiunea per mediu prin variabile de mediu. De asemenea, [`prisma/migrations/20261019153409_date_test/migration.sql`](prisma/migrations/20261019153409_date_test/migration.sql#L1) și [`prisma/seed.js`](prisma/seed.js#L10) conțin date de test cu `ParolaHash = 'hash123'`.
- **Recomandare:** Înlocuiește `url` din `schema.prisma` cu `env("DATABASE_URL")`, rotește parola PostgreSQL și evită stocarea parolelor în clar în repo.

---

### [CRITIC-2] Prețul de înscriere (`TaxaStandard`) este acceptat direct din inputul clientului
- **Locație:** [`services/inscriere.service.ts`](services/inscriere.service.ts#L79-L95)
- **Descriere:** La crearea unei înscrieri (`POST /inscrieri/create`), serviciul preia `data.TaxaStandard` direct din `req.body` fără a verifica taxa turneului din baza de date:
  ```ts
  const parsedTaxa = parseFloat(data.TaxaStandard as string) || 0;
  const created = await this.inscriereAccessor.addEntity({
    TurneuId: parsedTurneuId,
    UtilizatorId: parsedUtilizatorId,
    TaxaStandard: parsedTaxa,
    TaxaFinala: parsedTaxa,
    StatusPlata: 'Neplatit'
  });
  ```
- **Impact:** Un utilizator poate modifica request-ul HTTP pentru a se înscrie cu `TaxaStandard=0` sau cu o valoare negativă (ex. `-500`).
- **Recomandare:** Preia turneul din DB după `TurneuId` (verificând și `IsDeleted === false`), folosește `turneu.TaxaStandardInscriere` ca sursă de adevăr pe server și validează existența utilizatorului și a turneului.

---

### [RIDICAT-1] Stored / DOM XSS în `views/api-dashboard.ejs`
- **Locație:** [`views/api-dashboard.ejs`](views/api-dashboard.ejs#L481-L550), [`views/api-dashboard.ejs`](views/api-dashboard.ejs#L618-L633), [`views/api-dashboard.ejs`](views/api-dashboard.ejs#L674)
- **Descriere:** Deși template-urile EJS folosesc `<%= ... %>` (escape automat), dashboard-ul API construiește HTML prin template literals și îl atribuie la `.innerHTML`:
  - `buildRow(t)` injectează `${rawName}`, `${t.taxa_formatata}`, `${t.status_curent}` în `tbody.innerHTML` și în atribute `data-*`.
  - Blocul `GET BY ID` injectează `${t.nume_complet}` și `${t.taxa_formatata}` în `resultContent.innerHTML`.
  - `showToast(message)` injectează `${message}` (inclusiv `NumeTurneu` sau `err.message`) în `toastEl.innerHTML`.
- **Impact:** Un turneu creat cu numele `<img src=x onerror=alert(1)>` execută cod JavaScript arbitrar la deschiderea paginii `/api-dashboard`.
- **Recomandare:** Construiește elementele DOM cu `document.createElement` + `.textContent` sau aplică o funcție `escapeHtml(...)` înainte de orice inserare în `innerHTML`.

---

### [RIDICAT-2] Expunerea câmpurilor interne pe endpoint-urile API de scriere (`POST` / `PUT`)
- **Locație:** [`turneu.api.controller.ts`](turneu.api.controller.ts#L58-L73), [`services/turneu.service.ts`](services/turneu.service.ts#L233-L275)
- **Descriere:** `TurneuApiDto` din [`turneu.dto.ts`](turneu.dto.ts#L1-L23) are scopul declarat de a ascunde câmpuri interne (`IsDeleted`, `JocId`). Totuși, `createFromApi` și `updateFromApi` returnează entitatea brută Prisma, iar `TurneuApiController.create` și `update` o trimit direct în răspunsul JSON. În plus, [`views/api-dashboard.ejs`](views/api-dashboard.ejs#L674) citește `data.turneu?.Id` (câmp intern Prisma).
- **Recomandare:** Returnează `TurneuApiDto` și din `createFromApi` / `updateFromApi` și actualizează UI-ul să citească `id_turneu`.

---

### [RIDICAT-3] Lipsă autentificare, autorizare și protecție CSRF
- **Locație:** [`app.ts`](app.ts#L39-L75)
- **Descriere:** Deși tabela `Utilizator` modelează conturi cu `ParolaHash`, aplicația nu are sesiuni, login, verificări de rol sau token CSRF pe rutele MVC `POST`, nici `helmet` / rate-limiting.
- **Recomandare:** Introdu autentificare + middleware de autorizare, protecție CSRF pe formulare, `helmet()` și limitare de rată pe `/api/*`.

---

## 4. Bug-uri Funcționale & Validare

### [RIDICAT-4] Formularul de înscriere afișează `Taxa: undefined` și include turneele șterse logic
- **Locație:** [`inscriere.accesor.ts`](inscriere.accesor.ts#L26-L30), [`inscriere.model.ts`](inscriere.model.ts#L20-L27), [`services/inscriere.service.ts`](services/inscriere.service.ts#L68-L71), [`views/inscrieri/create.ejs`](views/inscrieri/create.ejs#L196-L198)
- **Descriere:**
  1. `InscriereAccessor.getCreateOptions()` returnează `{ Id, NumeTurneu, TaxaStandardInscriere }`.
  2. `InscriereCreateViewModel` și `views/inscrieri/create.ejs` așteaptă proprietatea `t.Taxa`, nu `t.TaxaStandardInscriere`. La runtime `t.Taxa` este `undefined`, rezultând textul `(Taxa:  RON)` în dropdown.
  3. Interogarea nu filtrează `where: { IsDeleted: false }`, astfel încât turneele șterse logic apar în continuare în lista de înscriere.
- **Recomandare:** Filtrează după `IsDeleted: false` în `getCreateOptions()` și mapează explicit `{ Id: t.Id, NumeTurneu: t.NumeTurneu, Taxa: Number(t.TaxaStandardInscriere) }` în `InscriereService`.

---

### [RIDICAT-5] Turneele șterse logic pot fi modificate prin `editPost` și `PUT /api/turnee/:id`
- **Locație:** [`turneu.accessor.ts`](turneu.accessor.ts#L35-L40), [`services/turneu.service.ts`](services/turneu.service.ts#L153-L168), [`services/turneu.service.ts`](services/turneu.service.ts#L260-L275)
- **Descriere:** `updateFromMvc` și `updateFromApi` apelează direct `turneuAccessor.updateEntity(id, ...)` fără a verifica mai întâi `IsDeleted: false`. Astfel, un turneu șters logic poate fi editat cu `200 OK` prin API sau MVC.
- **Recomandare:** Verifică existența activă cu `await this.turneuAccessor.getById(id)` înainte de actualizare și returnează `404` dacă lipsește sau este șters.

---

### [MEDIU-1] Validare insuficientă pentru `:id` și payload-uri `req.body`
- **Locație:** [`turneu.controller.ts`](turneu.controller.ts#L41), [`turneu.api.controller.ts`](turneu.api.controller.ts#L37), [`sponsor.controller.ts`](sponsor.controller.ts#L43-L76), [`notificare.controller.ts`](notificare.controller.ts#L34), [`services/turneu.service.ts`](services/turneu.service.ts#L128)
- **Descriere:**
  1. `parseInt(req.params.id as string)` nu este validat pentru `NaN` sau `<= 0` (ex. `/api/turnee/abc` aruncă `PrismaClientValidationError` -> `500` în loc de `400`, iar `parseInt("12abc")` devine `12`).
  2. `parseFloat(data.TaxaStandardInscriere as string) || 0` convertește tăcut valorile invalide în `0` și permite taxe negative.
  3. În `TurneuApiController.create`/`update` nu este validat `NumeTurneu` non-vid; orice excepție (inclusiv DB căzută) întoarce `400`, iar în `TurneuController.deletePost` orice excepție întoarce `404`.
  4. În `SponsorController.createPost`, un string non-numeric în `SumaOferita` produce `NaN` la Prisma.
- **Recomandare:** Validează strict parametrii și body-ul (ex. cu `zod`) și separă explicit codurile `400`, `404` și `500`.

---

### [MEDIU-2] Câmpul `EstePublic` neimplementat cap-coadă și statusul `Finalizat` lipsă la editare
- **Locație:** [`views/create.ejs`](views/create.ejs#L211-L220), [`views/edit.ejs`](views/edit.ejs#L205-L208), [`turneu.model.ts`](turneu.model.ts#L6), [`turneu.dto.ts`](turneu.dto.ts#L30), [`services/turneu.service.ts`](services/turneu.service.ts#L81-L86), [`prisma/schema.prisma`](prisma/schema.prisma#L113-L127)
- **Descriere:** Checkbox-ul `EstePublic` din `create.ejs` nu are coloană în `prisma/schema.prisma` și este ignorat de `TurneuService` (care lasă valoarea implicită `true` în `TurneuViewModel`). În `views/edit.ejs`, dropdown-ul `Status` nu include opțiunea `Finalizat` (prezentă în `create.ejs` și `api-dashboard.ejs`), resetând statusul la `Programat` la editare.
- **Recomandare:** Adaugă `Finalizat` în `views/edit.ejs` și fie implementează `EstePublic` în DB/Service/Edit, fie elimină-l din UI și DTO.

---

### [MEDIU-3] Link rupt în navbar și tratarea sumei `0` ca „Nedefinit” la sponsori
- **Locație:** [`views/sponsori/delete.ejs`](views/sponsori/delete.ejs#L35), [`views/sponsori/index.ejs`](views/sponsori/index.ejs#L112), [`views/sponsori/delete.ejs`](views/sponsori/delete.ejs#L67)
- **Descriere:** Linkul `href="/sponsori/notificari"` din `views/sponsori/delete.ejs` duce la `404` (ruta reală este `/notificari`). De asemenea, `<% if (s.SumaOferita) { %>` tratează `0` ca falsy și afișează `Nedefinit` în loc de `0.00 RON`.

---

## 5. Build, Configurare & Tipizare TypeScript

### [RIDICAT-6] Compilarea TypeScript (`tsc`) eșuează complet
- **Verificare executată:** `.\node_modules\.bin\tsc.cmd --noEmit` (TypeScript `7.0.2`).
- **Erori observate:**
  1. [`tsconfig.json`](tsconfig.json#L5): `error TS5108: Option 'moduleResolution=node10' has been removed.` (TS 7 nu mai acceptă `node10`; de asemenea lipsesc `"outDir": "./dist"` și `"strict": true`).
  2. [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts#L39): `error TS2749: 'Lifetime' refers to a value, but is being used as a type here.` (în `awilix` v14 tipul este `LifetimeType`).
  3. [`prisma7.config.ts`](prisma7.config.ts#L3-L12): fișier orfan pentru Prisma 7 într-un proiect care folosește `prisma` `^5.22.0` (fără `dotenv` instalat), producând erorile `TS2882`, `TS2307` și `TS2591`.
  4. [`package.json`](package.json#L6-L8): lipsesc scripturile `start`, `dev`, `build` și `typecheck`.
- **Recomandare:** Actualizează `tsconfig.json` pentru TS 7 (cu `outDir: "./dist"`), înlocuiește tipul `Lifetime` cu `LifetimeType` în `ContainerConfigurer`, elimină `prisma7.config.ts` și adaugă scripturile standard în `package.json`.

---

## 6. Arhitectură, Bază de Date, Cache & Logging

### [MEDIU-4] Lipsă tranzacții la creare turneu + notificare și `JocId: 1` hardcodat
- **Locație:** [`services/turneu.service.ts`](services/turneu.service.ts#L129-L145), [`services/turneu.service.ts`](services/turneu.service.ts#L237-L253)
- **Descriere:** `turneuAccessor.addEntity` și `notificareAccessor.addNotificare` rulează separat, fără `prisma.$transaction`. Dacă notificarea eșuează, turneul rămâne în DB dar cache-ul nu este invalidat. În plus, `JocId: 1` este hardcodat, presupunând că există un joc cu `Id = 1`.

### [MEDIU-5] Bypass Service layer pentru Sponsori/Notificări și tipizare `any` în Accessors
- **Locație:** [`sponsor.controller.ts`](sponsor.controller.ts), [`notificare.controller.ts`](notificare.controller.ts), `*.accessor.ts`, `interfaces/*.accessor.interface.ts`
- **Descriere:** `SponsorController` și `NotificareController` nu au strat de servicii, iar toți `Accessor`-ii folosesc `data: any` / `Promise<any>` și nu aplică `orderBy` sau paginare pe `getAll()`.

### [MEDIU-6] Limitări ale `MemoryCacheService` și configurării DI / `app.ts`
- **Locație:** [`infrastructure/memory-cache.service.ts`](infrastructure/memory-cache.service.ts#L22-L120), [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts#L49), [`app.ts`](app.ts#L83)
- **Descriere:**
  1. Serializarea JSON (`JSON.stringify` / `JSON.parse`) pierde prototipurile claselor (`TurneuViewModel`, `TurneuApiDto`) și transformă câmpurile `Date` (în `getRawById`) în string-uri la `CACHE HIT`.
  2. `sharedCache` static împiedică izolarea completă în teste și nu are limită maximă / evacuare activă pentru chei expirate neaccesate.
  3. `ContainerConfigurer` nu apelează `prisma.$disconnect()` la închiderea procesului (`SIGINT`/`SIGTERM`), iar `app.ts` hardcodează `const PORT = 3000` în loc de `process.env.PORT || 3000` (necesar în deployment IIS).

### [MEDIU-7] Coruperea secvențelor ANSI în transportul `Console` din `logger.service.ts`
- **Locație:** [`infrastructure/logger.service.ts`](infrastructure/logger.service.ts#L33-L42), [`infrastructure/logger.service.ts`](infrastructure/logger.service.ts#L67-L73)
- **Descriere:** `winston.format.colorize({ all: false, level: true })` rulează înaintea `logFormat`, astfel încât `level.toUpperCase()` transformă reset-ul ANSI `\x1b[39m` în `\x1b[39M` (invalid) și strică alinierea `.padEnd(5)`.

### [MEDIU-8] Lipsă middleware global de erori, rută 404 și configurare explicită `views`
- **Locație:** [`app.ts`](app.ts#L10-L85)
- **Descriere:** Lipsește un handler 404 final, middleware-ul de eroare Express `(err, req, res, next)` și `app.set('views', path.join(__dirname, 'views'))`.

---

## 7. Frontend EJS, Cod Mort & Teste (Scăzut)

- **[SCAZUT-1] Duplicare masivă în cele 12 view-uri EJS:** CSS-ul inline (~100+ linii), `<nav>` și `<footer>` sunt copiate în fiecare pagină, generând meniuri desincronizate între module și scripturi CDN fără `integrity` (SRI). Se recomandă extragerea în `views/partials/` și fișier CSS static în `public/`.
- **[SCAZUT-2] Cod mort și inconsistențe:**
  - [`utilizator.accessor.ts`](utilizator.accessor.ts) este nefolosit și instanțiază un `new PrismaClient()` separat.
  - `InscriereApiDto` ([`inscriere.dto.ts`](inscriere.dto.ts#L7-L21)), `SponsorAccessor.getDeleted/hardDelete`, `NotificareAccessor.count` și artefactele din [`generated/prisma`](generated/prisma) nu sunt utilizate.
  - Typo în numele fișierului [`inscriere.accesor.ts`](inscriere.accesor.ts) (un singur `s`).
  - Binding-uri redundante `.bind(this)` în constructori.
- **[SCAZUT-3] Lipsă teste automate:** [`package.json`](package.json#L7) nu conține niciun test unitar sau de integrare.

---

## 8. Plan Prioritizat de Remediere

1. **Prioritate 1 (Securitate & Bug-uri critice):** Mutarea `DATABASE_URL` din `schema.prisma` în `env("DATABASE_URL")`, calcularea taxei pe server în `InscriereService`, eliminarea XSS din `api-dashboard.ejs`, filtrarea `IsDeleted: false` + maparea `Taxa` în `InscriereAccessor.getCreateOptions()`.
2. **Prioritate 2 (Build, Validare & Corectitudine):** Repararea `tsconfig.json` + `ContainerConfigurer` (`LifetimeType`) pentru `tsc`, ștergerea `prisma7.config.ts`, blocarea editării pe turnee șterse logic, returnarea `TurneuApiDto` pe `POST`/`PUT`, validare strictă `:id`/body și corectarea linkului `/notificari` + `Finalizat` în `edit.ejs`.
3. **Prioritate 3 (Arhitectură & Mentenabilitate):** Tranzacții Prisma la creare turneu + notificare, `process.env.PORT || 3000`, reparare `colorize` în `logger.service.ts`, middleware global de erori/404, partials EJS și adăugarea testelor unitare.
