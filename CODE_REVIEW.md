# Code Review — CLUTCH (Tournament Manager / `ppaw_proiect`)

**Laborator 12 — Obiectiv 1: Code Review (Before & After)**  
**Proiect:** CLUTCH — Platformă de Organizare a Turneelor de Jocuri Video  
**Autor proiect:** Cioltan I. Georgiana (Grupa `3711a`)  
**Repository Git:** `https://github.com/GeorgianaCioltan/PPAW_proiect`  
**Data auditului:** 11 decembrie 2026  
**Stivă tehnică:** Node.js, Express.js v5, TypeScript 7, PostgreSQL, Prisma ORM 5, EJS, Bootstrap 5, Awilix DI, Winston

---

## Rezumat Executiv

Acest document prezintă complet cele două etape ale procesului de **Code Review** pentru **Laboratorul 12**:
- **Partea I (BEFORE — Starea inițială):** Auditul realizat pe codul existent după Laboratorul 11 (înainte de remedieri), evaluat față de conceptele PPAW și referința [1] (*Code Maze — „10 Things You Should Avoid in Your ASP.NET Core Controllers”*).
- **Partea II (AFTER — După remedieri):** Rezumatul comparativ Before/After al tuturor modificărilor aplicate și rezultatele verificărilor automate (`tsc --noEmit`, `tsc`, și `16/16` teste unitare și de integrare).

### Sumar Constatări Inițiale (Before) vs. Starea Finală (After)

| Severitate | Constatări inițiale (Before) | Zone afectate înainte de remedieri | Status final (After) |
| :--- | :---: | :--- | :---: |
| **Critic** | 2 | Credențiale DB în Git, manipulare taxă înscriere din client | **2 / 2 Remediate** |
| **Ridicat** | 6 | Stored/DOM XSS, build `tsc` rupt, leak DTO pe API, bug dropdown înscrieri, update pe entități șterse, lipsă protecție CSRF/API | **6 / 6 Remediate** |
| **Mediu** | 8 | Validare `id` (`NaN`), inconsistențe `Status`/`EstePublic`, link rupt navbar, lipsă tranzacții DB, bypass Service layer, cache/DI, corupere ANSI în logger, lipsă 404/error handler | **8 / 8 Remediate** |
| **Scăzut** | 5 | Duplicare în 12 view-uri EJS, cod mort (`utilizator.accessor.ts`, `prisma7.config.ts`), typo `inscriere.accesor.ts`, lipsă teste automate | **5 / 5 Remediate** |

---

# PARTEA I — Code Review Inițial („BEFORE” — Starea de dinaintea remedierilor)

## 1. Etapa 1 — Funcționalități implementate inițial (Lab 1–11)

La momentul auditului inițial, aplicația acoperea cerințele laboratoarelor 1–11:
- **Lab 1–4 (ORM Code First):** `13` modele în `prisma/schema.prisma`, `6` migrări SQL în `prisma/migrations/`, script `prisma/seed.js` și clase `Accessor`.
- **Lab 5–6 (MVC & MVC Complex):** CRUD pe `Turneu` (`/turnee`, ViewModel `TurneuViewModel`) și administrare înscrieri (`/inscrieri`, `/inscrieri/create`, `InscriereIndexViewModel`, `InscriereCreateViewModel`).
- **Lab 7–8 (API & Front-End `fetch()`):** Endpoint-uri `/api/turnee` cu `TurneuApiDto`, interfața `/api-dashboard` (`views/api-dashboard.ejs`) și ghidul de publicare IIS (`DEPLOYMENT_GUIDE.md`).
- **Lab 9 (Soft Delete & Hard Delete):** Soft Delete (`IsDeleted = true`) pe `Turneu` și `Sponsor`; Hard Delete pe `Notificare`.
- **Lab 10 (Business Layer, DTO & DI):** `services/turneu.service.ts`, `services/inscriere.service.ts`, interfețe în `interfaces/` și container `awilix` în `infrastructure/container.configurer.ts`.
- **Lab 11 (Cache & Logging):** `MemoryCacheService` și `LogManager` (`winston` + `winston-daily-rotate-file`).

---

## 2. Auditul Inițial al Controlerelor (Referința [1] Code Maze — Before)

Evaluarea celor 5 controllere în forma lor inițială (`turneu.controller.ts`, `turneu.api.controller.ts`, `inscriere.controller.ts`, `sponsor.controller.ts`, `notificare.controller.ts`):

| # | Regula din Referința [1] | Status inițial (Before) | Constatare concretă în codul inițial |
| :---: | :--- | :---: | :--- |
| 1 | **Fără Business Logic în controllere** | Parțial | `TurneuController`, `TurneuApiController` și `InscriereController` delegau către `Services`. Însă `sponsor.controller.ts` (liniile 42–50) parsa `parseFloat(SumaOferita)` și construia payload-ul direct în controller fără `SponsorService`. |
| 2 | **Fără Data Access Logic în controllere** | Parțial | `SponsorController` și `NotificareController` injectau și apelau direct `ISponsorAccessor` / `INotificareAccessor`, ocolind stratul `Services`. |
| 3 | **Fără Manual Model Mapping în controllere** | Parțial | Maparea ViewModel/DTO se făcea în `Services`, dar pe `POST /api/turnee` și `PUT /api/turnee/:id` (liniile 58–72), `TurneuApiController` primea și returna entitatea brută Prisma fără mapare în `TurneuApiDto`. |
| 4 | **Fără Exception Handling Clutter (`try/catch` repetitiv)** | Neîndeplinit | Toate cele 5 controllere aveau blocuri `try { ... } catch (error)` în fiecare metodă asincronă, fără middleware global de erori. `TurneuController.deletePost` (linia 130) și `TurneuApiController.softDelete` (linia 88) masca orice eroare (inclusiv 500 DB) sub `404`. |
| 5 | **Fără Repetitive Logic** | Neîndeplinit | `const id = parseInt(req.params.id as string);` și verificările `if (!entitate) return 404` se repetau în 10+ metode, fără validare centralizată a parametrului `:id`. |
| 6 | **Fără Manual Authorization Checks / Autorizare lipsă** | Neîndeplinit | Nu exista niciun middleware de autentificare/autorizare, CSRF sau protecție declarativă pe rutele de modificare/ștergere. |
| 7 | **Fără Tight Coupling (`new` în controllere)** | Îndeplinit | Toate controllerele primeau dependențele prin constructor din `awilix` (deși aveau un fallback cu `as any`). |
| 8 | **Fără God / „Fat” Controllers** | Îndeplinit | Controllerele erau separate pe entități/canale (44–133 linii fiecare). |
| 9 | **Fără Hardcoded Routing / Magic Strings** | Parțial | Rutele erau centralizate în `app.ts`, însă numele de rezolvare DI (`'turneuController'` etc.) și cheile de cache erau string-uri magice, iar în `views/sponsori/delete.ejs` (linia 35) exista un link hardcodat greșit `/sponsori/notificari`. |
| 10 | **Fără blocarea programării asincrone** | Îndeplinit | Metodele I/O foloseau `async` / `await` corect. |

---

## 3. Constatări Inițiale de Securitate (Before)

### [CRITIC-1] Credențiale de bază de date hardcodate în `prisma/schema.prisma`
- **Locație inițială:** `prisma/schema.prisma:5-8`
- **Cod inițial:**
  ```prisma
  datasource db {
    provider = "postgresql"
    url      = "postgresql://postgres:Student336525@localhost:5432/lab4_codefirst?schema=public"
  }
  ```
- **Descriere & Impact:** Parola și string-ul de conexiune PostgreSQL erau commit-uite în clar în Git (deși `.env` era în `.gitignore`), imposibil de suprascris prin variabile de mediu. În plus, `prisma/migrations/20261019153409_date_test/migration.sql` și `prisma/seed.js` conțineau parola de test în clar `'hash123'` pentru `ParolaHash`.

### [CRITIC-2] Prețul de înscriere (`TaxaStandard`) acceptat din inputul clientului
- **Locație inițială:** `services/inscriere.service.ts:79-95`
- **Cod inițial:**
  ```ts
  const parsedTaxa = parseFloat(data.TaxaStandard as string) || 0;
  const created = await this.inscriereAccessor.addEntity({
    TurneuId: parsedTurneuId,
    UtilizatorId: parsedUtilizatorId,
    TaxaStandard: parsedTaxa,
    TaxaFinala: parsedTaxa, // Fără discount momentan
    StatusPlata: 'Neplatit'
  });
  ```
- **Descriere & Impact:** Serverul avea încredere totală în `req.body.TaxaStandard` fără să interogheze taxa turneului din baza de date; un client putea trimite `TaxaStandard=0` sau valori negative.

### [RIDICAT-1] Stored / DOM XSS în `views/api-dashboard.ejs`
- **Locație inițială:** `views/api-dashboard.ejs:481-550, 618, 626-632, 674`
- **Cod inițial:**
  ```js
  return `<tr data-id="${t.id_turneu}">...<span>${rawName}</span>...</tr>`;
  // și în GET by ID / toast:
  resultContent.innerHTML = `...${t.nume_complet}...`;
  showToast(`✓ Turneul "<strong>${NumeTurneu}</strong>" ...`);
  ```
- **Descriere & Impact:** Valorile venite din DB/API (`rawName`, `t.nume_complet`, `t.status_curent`, `NumeTurneu`, `err.message`) erau interpolate neescapat în `innerHTML` și în atribute HTML `data-*`, plus `onclick="..."` inline pe butonul de închidere al toast-ului. Un turneu cu numele `<img src=x onerror=alert(1)>` declanșa XSS la deschiderea `/api-dashboard`.

### [RIDICAT-2] Expunerea câmpurilor interne pe API `POST` / `PUT`
- **Locație inițială:** `turneu.api.controller.ts:58-73`, `services/turneu.service.ts:233-275`, `views/api-dashboard.ejs:674`
- **Descriere & Impact:** Contrar scopului declarat în `turneu.dto.ts` (ascunderea `IsDeleted` și `JocId`), `createFromApi` și `updateFromApi` returnau entitatea brută Prisma, iar controllerul o trimitea ca JSON. Inclusiv `api-dashboard.ejs` citea `data.turneu?.Id` în loc de `id_turneu`.

### [RIDICAT-3] Lipsă protecție CSRF, headere de securitate și rate limiting
- **Locație inițială:** `app.ts:32-75`
- **Descriere & Impact:** Formularele `POST` (`/turnee/create`, `/turnee/edit/:id`, `/turnee/delete/:id`, `/inscrieri/create`, `/sponsori/create`, `/sponsori/delete/:id`, `/notificari/delete/:id`) nu aveau token CSRF; lipseau headerele de securitate HTTP și limitarea de rată pe `/api/*`.

---

## 4. Constatări Inițiale Funcționale & Validare (Before)

### [RIDICAT-4] Formularul de înscriere afișa `Taxa: undefined` și includea turneele șterse logic
- **Locație inițială:** `inscriere.accesor.ts:26-30`, `inscriere.model.ts:22`, `services/inscriere.service.ts:68-71`, `views/inscrieri/create.ejs:197`
- **Cod inițial:**
  ```ts
  // inscriere.accesor.ts
  const turnee = await this.prisma.turneu.findMany({
    select: { Id: true, NumeTurneu: true, TaxaStandardInscriere: true }
  });
  ```
  ```ejs
  <!-- views/inscrieri/create.ejs -->
  <option value="<%= t.Id %>"><%= t.NumeTurneu %> (Taxa: <%= t.Taxa %> RON)</option>
  ```
- **Impact:**
  1. Prisma returna proprietatea `TaxaStandardInscriere`, dar view-ul și `InscriereCreateViewModel` așteptau `t.Taxa` -> în UI apărea `(Taxa:  RON)`.
  2. Lipsea filtrul `where: { IsDeleted: false }`, deci turneele șterse logic apăreau în dropdown-ul de înscriere.

### [RIDICAT-5] Turneele șterse logic puteau fi editate prin MVC și API
- **Locație inițială:** `turneu.accessor.ts:35-40`, `services/turneu.service.ts:153-168, 260-275`
- **Descriere & Impact:** `updateEntity` executa `prisma.turneu.update({ where: { Id: id }, data })` fără condiția `IsDeleted: false`, iar serviciul nu verifica existența activă înainte de update. Un turneu șters logic putea fi modificat prin `PUT /api/turnee/:id` sau `POST /turnee/edit/:id` cu răspuns `200 OK`.

### [MEDIU-1] Validare deficitară pentru `:id` și payload-uri
- **Locație inițială:** toate controllerele, `services/turneu.service.ts:128`, `sponsor.controller.ts:48`
- **Descriere & Impact:**
  - `parseInt(req.params.id as string)` producea `NaN` pentru `/api/turnee/abc` -> eroare Prisma `500` în loc de `400`, iar `"12abc"` devenea `12`.
  - `parseFloat(data.TaxaStandardInscriere as string) || 0` transforma tăcut string-uri invalide în `0` și accepta taxe negative.
  - `NumeTurneu` și `NumeSponsor` nu erau validate pentru string gol/lipsă; în `SponsorController.createPost`, un text non-numeric în `SumaOferita` trimitea `NaN` la Prisma.

### [MEDIU-2] Câmpul `EstePublic` neimplementat în backend și `Finalizat` lipsă în `views/edit.ejs`
- **Locație inițială:** `views/create.ejs:214`, `views/edit.ejs:205-208`, `turneu.model.ts:6`, `prisma/schema.prisma:113-127`
- **Descriere & Impact:** Deși `views/create.ejs` avea switch-ul `EstePublic` (cerut în Lab 5), tabela `Turneu` din Prisma nu avea coloana `EstePublic`, iar `TurneuService` ignora câmpul. În `views/edit.ejs`, `<select name="Status">` avea doar `Programat` și `In Desfasurare`, lipsind `Finalizat` (resetând statusul la `Programat` la salvare).

### [MEDIU-3] Link rupt `/sponsori/notificari` și sumă `0` afișată ca `Nedefinit`
- **Locație inițială:** `views/sponsori/delete.ejs:35, 67`, `views/sponsori/index.ejs:112`
- **Descriere & Impact:** Linkul din navbar-ul `views/sponsori/delete.ejs` trimitea spre `/sponsori/notificari` (404, ruta reală fiind `/notificari`). Condiția `<% if (s.SumaOferita) { %>` trata `0` ca falsy și afișa `Nedefinit`.

---

## 5. Constatări Inițiale de Build, Arhitectură, Infrastructură & Calitate (Before)

### [RIDICAT-6] Compilarea TypeScript (`tsc`) eșua complet
- **Verificare inițială (`.\node_modules\.bin\tsc.cmd --noEmit` pe TS `7.0.2`):**
  1. `tsconfig.json(5,25): error TS5108: Option 'moduleResolution=node10' has been removed.` (plus `"strict": false` și lipsă `"outDir": "./dist"`).
  2. `infrastructure/container.configurer.ts(39,53): error TS2749: 'Lifetime' refers to a value, but is being used as a type here.` (în `awilix` v14 tipul este `LifetimeType`).
  3. `prisma7.config.ts`: fișier orfan pentru Prisma 7 într-un proiect pe `prisma` `^5.22.0` (fără `dotenv`), generând `TS2882`, `TS2307`, `TS2591`.
  4. `package.json` nu avea scripturi `dev`, `build`, `typecheck`, `start`.

### [MEDIU-4] Lipsă tranzacție DB la creare turneu + notificare și `JocId: 1` hardcodat
- **Locație inițială:** `services/turneu.service.ts:129-145, 237-253`
- **Descriere & Impact:** `addEntity` și `addNotificare` rulau separat; dacă notificarea pica, turneul rămânea salvat fără invalidarea cache-ului. `JocId: 1` era hardcodat, eșuând cu eroare FK dacă tabela `Joc` nu avea `Id = 1`.

### [MEDIU-5] Bypass Service layer & lipsă tipizare / `orderBy` în Accessors
- **Locație inițială:** `sponsor.controller.ts`, `notificare.controller.ts`, `*.accessor.ts`
- **Descriere & Impact:** Sponsorii și Notificările săreau peste Business Layer; Accessor-ii foloseau `any` și nu specificau `orderBy` la `findMany()`.

### [MEDIU-6] Limitări `MemoryCacheService`, lifecycle Prisma și `PORT` hardcodat
- **Locație inițială:** `infrastructure/memory-cache.service.ts`, `infrastructure/container.configurer.ts:49`, `app.ts:83`
- **Descriere & Impact:** Cache-ul nu avea limită de intrări (`maxEntries`), protecție la `JSON.parse` sau mod izolat pentru teste; `ContainerConfigurer` nu apela `prisma.$disconnect()` la oprire; `app.ts` hardcoda `const PORT = 3000` (blocând `process.env.PORT` necesar în IIS).

### [MEDIU-7] Coruperea codurilor ANSI în `infrastructure/logger.service.ts`
- **Locație inițială:** `infrastructure/logger.service.ts:36-41, 67-73`
- **Cod inițial:** `winston.format.colorize({ all: false, level: true })` rulat înaintea `level.toUpperCase().padEnd(5)`.
- **Impact:** Secvența `\x1b[32minfo\x1b[39m` era transformată în `\x1b[32mINFO\x1b[39M` (`\x1b[39M` este cod de reset ANSI invalid) și `.padEnd(5)` era ignorat din cauza lungimii caracterelor ANSI.

### [MEDIU-8] Lipsă rută 404, middleware global de erori și cale explicită `views`
- **Locație inițială:** `app.ts`
- **Descriere & Impact:** Lipseau handler-ul 404, middleware-ul global `(err, req, res, next)` și `app.set('views', ...)`.

### [SCAZUT-1..3] Duplicare EJS, cod mort, typo și lipsă teste
- Cele `12` fișiere `.ejs` duplicau integral `<head>`, ~120 linii de `<style>`, `<nav>` și `<footer>` (ducând la meniuri diferite între pagini).
- Fișiere/simboluri moarte: `utilizator.accessor.ts` (instanția un `new PrismaClient()` separat), `InscriereApiDto` nefolosit în `inscriere.dto.ts`, typo `inscriere.accesor.ts` (un singur `s`).
- `package.json` nu avea niciun test automat (`echo "Error: no test specified" && exit 1`).

---

# PARTEA II — Remedieri Aplicate & Verificare Finală („AFTER”)

## 6. Comparație Audit Controllere (Referința [1] — Before vs. After)

| # | Regula din Referința [1] | Before | After | Implementare finală |
| :---: | :--- | :---: | :---: | :--- |
| 1 | **Fără Business Logic în controllere** | Parțial | **Îndeplinit** | Toate cele 5 controllere delegă exclusiv în `Services` (`TurneuService`, `InscriereService`, [`SponsorService`](services/sponsor.service.ts), [`NotificareService`](services/notificare.service.ts)). |
| 2 | **Fără Data Access Logic în controllere** | Parțial | **Îndeplinit** | Niciun controller nu importă `PrismaClient` sau `Accessor`-i. |
| 3 | **Fără Manual Model Mapping în controllere** | Parțial | **Îndeplinit** | `Services` returnează ViewModels / `TurneuApiDto` inclusiv pentru `POST` și `PUT /api/turnee`. |
| 4 | **Fără Exception Handling Clutter (`try/catch`)** | Neîndeplinit | **Îndeplinit** | Eliminate toate blocurile `try/catch` din controllere; Express 5 propagă erorile către [`globalErrorHandler`](infrastructure/http.middleware.ts). |
| 5 | **Fără Repetitive Logic** | Neîndeplinit | **Îndeplinit** | Validare centralizată `:id` cu `app.param('id', validateIdParam)` + `getValidatedId(req)`. |
| 6 | **Protecție declarativă prin middleware** | Neîndeplinit | **Parțial (asumat)** | Rutele rămân accesibile direct pentru evaluare, protejate prin `securityHeaders`, `csrfProtection` și `createApiRateLimiter` în [`infrastructure/http.middleware.ts`](infrastructure/http.middleware.ts). |
| 7 | **Fără Tight Coupling (`new` în controllere)** | Îndeplinit | **Îndeplinit** | Constructor Injection prin interfețe rezolvate per-request via `awilix`. |
| 8 | **Fără God / „Fat” Controllers** | Îndeplinit | **Îndeplinit** | Controllere concise (32–78 linii). |
| 9 | **Fără Hardcoded Routing / Magic Strings** | Parțial | **Îndeplinit** | `CONTROLLER_KEYS` în [`app.ts`](app.ts) și navbar unic în [`views/partials/navbar.ejs`](views/partials/navbar.ejs). |
| 10 | **Programare asincronă corectă** | Îndeplinit | **Îndeplinit** | `async`/`await` consecvent pe toate acțiunile I/O. |

---

## 7. Rezumat Remedieri pe Constatări (Before vs. After)

| ID | Ce era înainte (Before) | Ce s-a modificat și verificat (After) |
| :--- | :--- | :--- |
| **CRITIC-1** | Parolă DB în clar în `schema.prisma`; `'hash123'` în `seed.js`. | `url = env("DATABASE_URL")` în [`prisma/schema.prisma`](prisma/schema.prisma); [`infrastructure/env.loader.ts`](infrastructure/env.loader.ts); [`.env.example`](.env.example); hash `scrypt` idempotent în [`prisma/seed.js`](prisma/seed.js). |
| **CRITIC-2** | `InscriereService` accepta `TaxaStandard` din `req.body`. | Taxa este preluată exclusiv din DB (`turneu.TaxaStandardInscriere`) în [`services/inscriere.service.ts`](services/inscriere.service.ts); previzualizare `readonly` în [`views/inscrieri/create.ejs`](views/inscrieri/create.ejs). |
| **RIDICAT-1** | `innerHTML` neescapat + `onclick` inline în `api-dashboard.ejs`. | Construcție DOM sigură (`createElement` + `textContent` + `dataset`) în [`views/api-dashboard.ejs`](views/api-dashboard.ejs); escaparea XSS confirmată prin test de integrare. |
| **RIDICAT-2** | `POST`/`PUT /api/turnee` expuneau `IsDeleted` și `JocId`. | Returnează `TurneuApiDto`; `api-dashboard.ejs` folosește `id_turneu`. |
| **RIDICAT-3** | Lipsă CSRF, headere securitate și rate limit. | `csrfProtection` (Double-Submit Cookie + `_csrf` în toate formularele), `securityHeaders`, `createApiRateLimiter` în [`infrastructure/http.middleware.ts`](infrastructure/http.middleware.ts). |
| **RIDICAT-4** | `t.Taxa` era `undefined` și apăreau turnee șterse în dropdown. | Filtrare `IsDeleted: false` în [`inscriere.accessor.ts`](inscriere.accessor.ts) și mapare `TaxaStandardInscriere` -> `Taxa` în [`services/inscriere.service.ts`](services/inscriere.service.ts). |
| **RIDICAT-5** | Turneele cu `IsDeleted = true` puteau fi editate. | Verificare `IsDeleted: false` + `NotFoundError` (`404`) în `TurneuService` și [`turneu.accessor.ts`](turneu.accessor.ts). |
| **RIDICAT-6** | `tsc` pica (`node10`, `Lifetime`, `prisma7.config.ts`). | Reparate [`tsconfig.json`](tsconfig.json) (`strict: true`, `outDir: ./dist`), `LifetimeType` în [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts), șters `prisma7.config.ts`, scripturi în [`package.json`](package.json). |
| **MEDIU-1** | `parseInt(id)` fără validare -> 500; taxe negative/NaN -> `0`. | [`infrastructure/validation.ts`](infrastructure/validation.ts) + [`infrastructure/errors.ts`](infrastructure/errors.ts) + `app.param('id', validateIdParam)`. |
| **MEDIU-2** | `EstePublic` lipsă în DB/Service/Edit; `Finalizat` lipsă în `edit.ejs`. | Migrarea `20261211151524_lab12_add_estepublic_turneu` + suport complet în Create/Edit/Details/Index/API; `Finalizat` adăugat în [`views/edit.ejs`](views/edit.ejs). |
| **MEDIU-3** | Link `/sponsori/notificari` (404); `0` RON afișat `Nedefinit`. | Navbar unificat (`/notificari`) și verificare `!== null && !== undefined` în [`views/sponsori/index.ejs`](views/sponsori/index.ejs) și [`views/sponsori/delete.ejs`](views/sponsori/delete.ejs). |
| **MEDIU-4** | Creare turneu + notificare fără tranzacție; `JocId: 1` hardcodat. | `prisma.$transaction` în `createWithNotification` și rezolvare dinamică `JocId`. |
| **MEDIU-5** | Sponsor/Notificare fără Services; `any` și fără `orderBy`. | Adăugate `SponsorService` & `NotificareService`; Accessor-ii tipizați cu `@prisma/client` și `orderBy`. |
| **MEDIU-6** | Cache nelimitat, fără `$disconnect()`, `PORT` hardcodat. | `maxEntries` + `isolated` în [`infrastructure/memory-cache.service.ts`](infrastructure/memory-cache.service.ts); `dispose()` pe `SIGINT`/`SIGTERM` și `process.env.PORT \|\| 3000` în [`app.ts`](app.ts). |
| **MEDIU-7** | Reset ANSI corupt (`\x1b[39M`) în console logger. | Colorizare separată pe eticheta formatată și sanitizare CRLF în [`infrastructure/logger.service.ts`](infrastructure/logger.service.ts). |
| **MEDIU-8** | Fără handler 404/erori și cale `views` implicită. | `notFoundHandler`, `globalErrorHandler` și `resolveViewsDirectory()` în [`app.ts`](app.ts). |
| **SCAZUT-1..3** | Duplicare EJS, cod mort, typo fișier, 0 teste. | Extrase [`views/partials/`](views/partials/navbar.ejs), șters `utilizator.accessor.ts`, redenumit [`inscriere.accessor.ts`](inscriere.accessor.ts), adăugate `16` teste în [`tests/`](tests/app.integration.test.ts). |

---

## 8. Verificări Automate Executate după Ultima Modificare

- `.\node_modules\.bin\tsc.cmd --noEmit` -> **Exit 0** (`strict: true`, 0 erori).
- `.\node_modules\.bin\tsc.cmd` -> **Exit 0** (compilare completă în `./dist`).
- `.\node_modules\.bin\tsx.cmd --test tests\validation-and-cache.test.ts tests\services.test.ts tests\app.integration.test.ts` -> **16/16 passed** (`6` suite, `0` fail, `0` skipped).
- `node --test dist\tests\validation-and-cache.test.js dist\tests\services.test.js dist\tests\app.integration.test.js` -> **16/16 passed** (`6` suite, `0` fail, `0` skipped).
