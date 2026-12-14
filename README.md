# CLUTCH — Tournament Manager (Proiect PPAW)

Platformă web pentru organizarea și administrarea turneelor de jocuri video, realizată cu **Node.js, Express.js v5, TypeScript 7, PostgreSQL, Prisma ORM 5, EJS, Awilix DI, Winston și RabbitMQ (`amqplib`)**.

---

## Arhitectură și Laboratoare Implementate (Lab 1 – Lab 13)

- **ORM Code First & Migrări SQL (Lab 1–4):** `13` modele relaționale în [`prisma/schema.prisma`](prisma/schema.prisma), migrări versionate în `prisma/migrations/` și date demo idempotente în [`prisma/seed.js`](prisma/seed.js).
- **MVC & MVC Complex (Lab 5–6):** Rute server-side EJS (`/turnee`, `/inscrieri`, `/sponsori`, `/notificari`) cu layout modular (`views/partials/`) și ViewModel-uri dedicate.
- **REST API & Dashboard `fetch()` (Lab 7–8):** Endpoint-uri JSON (`/api/turnee`, `/api/inscrieri`), interfață dinamică [`views/api-dashboard.ejs`](views/api-dashboard.ejs) și ghid de publicare pe Microsoft IIS ([`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md)).
- **Soft Delete vs. Hard Delete (Lab 9):** Ștergere logică (`IsDeleted = true`) pentru `Turneu` și `Sponsor`; ștergere fizică pentru `Notificare`.
- **Business Layer, DTO Security & DI Container (Lab 10):** Servicii în `services/`, Accessori în `*.accessor.ts`, contracte în `interfaces/`, DTO-uri securizate (`TurneuApiDto`, `InscriereApiDto`) și container `awilix` în [`infrastructure/container.configurer.ts`](infrastructure/container.configurer.ts) (`SINGLETON` / `SCOPED` / `TRANSIENT`).
- **MemoryCache & Structured Logging (Lab 11):** [`MemoryCacheService`](infrastructure/memory-cache.service.ts) cu TTL absolut și limită de intrări + [`LogManager`](infrastructure/logger.service.ts) cu `winston` și rotație zilnică în `logs/`.
- **Code Review, Securitate & Teste Automate (Lab 12):** Remedieri complete în [`CODE_REVIEW.md`](CODE_REVIEW.md) (CSRF Double-Submit Cookie, DOM XSS-safe, validare strictă `:id`, rate limiting API, calcul taxă exclusiv din DB, tranzacții Prisma, teste unitare și de integrare).
- **Pub/Sub, Message Queue & RabbitMQ Fanout (Lab 13):**
  - **Pub/Sub in-process:** `TurneuActualizat`, `EventPublisher`, `ConsumerService`, `TurneuCacheEventConsumer`, `TurneuAuditConsumer` (`logs/audit.log`), `TurneuNotificareConsumer`.
  - **Message Queue + Worker separat + DLQ:** Comanda `TrimiteEmailConfirmareInscriere` trimisă prin `CommandSender` în coada durabilă `comenzi.inscriere` (cu `comenzi.dlx` / `comenzi.inscriere.dlq`) și procesată asincron de Worker-ul [`worker/inscriere-worker.ts`](worker/inscriere-worker.ts).
  - **Pub/Sub prin RabbitMQ (Fanout):** `TurneuUpdatedForwarder` + `TurneuEventsSubscriber` (cozi exclusive temporare pe exchange-ul `evenimente.turnee`) pentru invalidare sincronizată a cache-ului între instanțe multiple (`:3000`, `:3001`).

---

## Documente din Repository

- [`DOCUMENTATIE.md`](DOCUMENTATIE.md) — Documentația completă a proiectului (Proiectare, Implementare, Utilizare, Bibliografie).
- [`LAB10.md`](LAB10.md) — Rezumat Business Layer, DTO & DI Lifetimes.
- [`LAB11.md`](LAB11.md) — Rezumat MemoryCache & Logging.
- [`CODE_REVIEW.md`](CODE_REVIEW.md) — Raport Code Review (Before & After) & securitate.
- [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) — Ghid complet de deployment pe Windows Server / Microsoft IIS (`iisnode`).
- [`LAB13.md`](LAB13.md) — Documentație Pub/Sub, RabbitMQ Message Queue, Fanout, DLQ & răspunsuri laborator.

---

## Pornire Rapidă

### 1. Prerequisite
- Node.js `v20+` (`v24.22.1` verificat)
- PostgreSQL `15+` activ pe portul `5432`
- Docker Desktop (pentru RabbitMQ local pe porturile `5672` / `15672`)

### 2. Configurare și Bază de Date
```powershell
npm install
Copy-Item .env.example .env   # completați DATABASE_URL
npx prisma generate
npx prisma migrate deploy
node prisma/seed.js
```

### 3. Pornire RabbitMQ (pentru funcționalitățile asincrone & multi-instanță)
```powershell
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:management
```

### 4. Rulare Aplicație, Worker și Teste
```powershell
# Verificare statică, compilare și teste automate
npm run typecheck
npm run build
npm test

# Pornire instanță principală (port 3000)
npm run dev

# Pornire a doua instanță pentru testare Fanout (port 3001)
npm run dev:instance2

# Pornire Worker separat pentru procesarea comenzilor de confirmare înscrieri
npm run worker

# Trimitere lot demo de 6 comenzi + 1 mesaj DLQ către coada RabbitMQ
npm run demo:commands -- --count=6 --dlq
```

### Rute Principale
- MVC Turnee: `http://localhost:3000/turnee`
- MVC Subscripții (Înscrieri): `http://localhost:3000/inscrieri`
- MVC Sponsori: `http://localhost:3000/sponsori`
- MVC Notificări: `http://localhost:3000/notificari`
- API Dashboard: `http://localhost:3000/api-dashboard`
- REST API: `GET/POST /api/turnee`, `GET/PUT/DELETE /api/turnee/:id`, `GET/POST /api/inscrieri`
- RabbitMQ Management UI: `http://localhost:15672` (`guest` / `guest`)
