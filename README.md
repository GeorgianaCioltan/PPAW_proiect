# PPAW - Laborator 11: Cache în Memorie (MemoryCache) & Loguri în Aplicație

Acest document prezintă adaptarea și implementarea cerințelor din **Laboratorul 11** în proiectul **Tournament Manager** (Node.js, TypeScript, Express, Prisma ORM, Awilix DI).

---

## Obiective Realizate

1. **Cache în memorie (`MemoryCache`) la nivelul Servicii (Business Layer)**:
   - Implementat prin interfața `ICache` (`interfaces/cache.interface.ts`) și clasa `MemoryCacheService` (`infrastructure/memory-cache.service.ts`).
   - Integrat în serviciile principale `TurneuService` și `InscriereService`, cu invalidare automată a cache-ului la operațiile de adăugare, actualizare și ștergere logică (`add`, `update`, `softDelete`).
   - Înregistrat ca **Singleton** în containerul de Dependency Injection (`awilix`) și injectat prin constructor în servicii.
2. **Sistem de loguri în aplicație**:
   - Configurat folosind `winston` și `winston-daily-rotate-file` (echivalentul Node.js pentru `NLog` din exemplul C#), cu rotație zilnică în `logs/log.txt` și `logs/log.YYYYMMDD.txt`.
   - Integrat prin `LogManager.getCurrentClassLogger('...')` în servicii, infrastructură și controllere pentru a înregistra operațiile pe entități, evenimentele de cache (`CACHE HIT` / `CACHE MISS` / invalidare) și erorile din blocurile `try / catch`.

---

## 1. Cache în memorie (`MemoryCacheService`)

### Etapa 1: Interfața `ICache` și implementarea `MemoryCacheService`

În laboratorul model (C#), `MemoryCacheService` implementează `ICache` peste `System.Runtime.Caching.MemoryCache.Default` și serializează obiectele prin `BinaryFormatter`. În Node.js / TypeScript, implementarea din `infrastructure/memory-cache.service.ts` oferă aceleași metode și comportament:

- `get<T>(key: string): T | null` — verifică validitatea/expirarea și deserializează valoarea din cache.
- `set(key: string, objectData: unknown, cacheTime?: number): void` — ignoră valorile `null`/`undefined`, setează expirarea absolută (implicit `60` minute) și salvează obiectul serializat JSON în store-ul static partajat (`MemoryCacheService.sharedCache`).
- `isSet(key: string): boolean` — verifică existența cheii și o elimină automat dacă a expirat.
- `remove(key: string): void` — elimină o cheie specifică.
- `removeByPattern(pattern: string): void` — elimină toate cheile care încep cu prefixul dat.
- `clear(): void` — golește întregul cache.

### Etapa 2: Integrarea în nivelul Servicii & Resetarea la modificări

În `services/turneu.service.ts` și `services/inscriere.service.ts`, citirile trec prin metoda helper `getOrSetCache<T>(key, fetcher)`:
1. Dacă cheia există și este validă în cache (`cacheManager.isSet(key)`), rezultatul este returnat direct din memorie (`CACHE HIT`), fără interogarea bazei de date.
2. Dacă cheia lipsește sau a expirat (`CACHE MISS`), datele sunt preluate din baza de date prin Accessor, mapate în ViewModel/DTO și salvate în cache (`cacheManager.set(key, result)`).

#### Chei de cache și invalidare

| Serviciu | Metodă | Cheie Cache | Invalidare la modificare |
| :--- | :--- | :--- | :--- |
| `TurneuService` | `getAllViewModels()` | `turnee_viewmodels_all` | `createFromMvc`, `createFromApi`, `updateFromMvc`, `updateFromApi`, `softDelete` |
| `TurneuService` | `getViewModelById(id)` | `turneu_viewmodel_<id>` | `updateFromMvc`, `updateFromApi`, `softDelete` |
| `TurneuService` | `getRawById(id)` | `turneu_raw_<id>` | `updateFromMvc`, `updateFromApi`, `softDelete` |
| `TurneuService` | `getAllApiDtos()` | `turnee_apidtos_all` | `createFromMvc`, `createFromApi`, `updateFromMvc`, `updateFromApi`, `softDelete` |
| `TurneuService` | `getApiDtoById(id)` | `turneu_apidto_<id>` | `updateFromMvc`, `updateFromApi`, `softDelete` |
| `InscriereService` | `getAllForIndex()` | `inscrieri_all` | `createInscriere` + modificări pe `Turneu` |
| `InscriereService` | `getCreateViewModel()` | `inscrieri_create_options` | `createInscriere` + modificări pe `Turneu` |

### Înregistrarea în Containerul DI (`infrastructure/container.configurer.ts`)

```typescript
container.register({
  prisma: asValue(new PrismaClient()),
  cacheTime: asValue(60),
  cacheManager: asClass(MemoryCacheService).singleton()
});
```

> **Observație:** `cacheManager` este înregistrat cu `.singleton()` astfel încât toate cererile HTTP (care folosesc servicii cu `Lifetime.SCOPED`) să partajeze același cache în memorie.

---

## 2. Sistem de loguri (`LogManager` + `Winston`)

### Configurare (`infrastructure/logger.service.ts`)

Configurația este echivalentul fișierului `NLog.config` din laborator:
- **Pachete utilizate**: `winston` și `winston-daily-rotate-file`
- **Nivel minim**: `trace` (`fatal`, `error`, `warn`, `info`, `debug`, `trace`)
- **Transporturi**:
  - `logs/log.txt` — fișierul principal de loguri (echivalent `fileName="log.txt"`)
  - `logs/log.YYYYMMDD.txt` — arhivare/rotație zilnică după dată (echivalent `archiveEvery="Day"`, `archiveDateFormat="yyyyMMdd"`)
  - `Console` — afișare formatată în terminal în timpul rulării

### Utilizare în clase (`LogManager.getCurrentClassLogger`)

Fiecare serviciu și controller declară propriul logger de clasă:

```typescript
private readonly logger = LogManager.getCurrentClassLogger('TurneuService');
```

Operațiile critice sunt încadrate în blocuri `try / catch`, logând erorile cu detalii și stack trace:

```typescript
try {
  return await this.getOrSetCache<TurneuViewModel[]>('turnee_viewmodels_all', async () => {
    const turnee = await this.turneuAccessor.getAll();
    return turnee.map(t => new TurneuViewModel(
      t.Id,
      t.NumeTurneu,
      Number(t.TaxaStandardInscriere),
      t.Status || ''
    ));
  });
} catch (error) {
  this.logger.error(error, 'Error on getting turnee viewmodels from db');
  throw error;
}
```

### Exemplu de log generat (`logs/log.txt`)

```text
2026-12-07 18:46:58.945 | INFO  | [ContainerConfigurer] Configurare DI container cu Service Lifetime = SCOPED
2026-12-07 18:46:58.958 | DEBUG | [TurneuService] [r0tlir] getAllViewModels apelat
2026-12-07 18:46:58.959 | INFO  | [TurneuService] [r0tlir] CACHE MISS -> key="turnee_viewmodels_all", preluare din baza de date
2026-12-07 18:46:58.960 | TRACE | [MemoryCacheService] Cache SET key="turnee_viewmodels_all" (TTL: 60 min)
2026-12-07 18:46:58.960 | DEBUG | [TurneuService] [ssfeh] getAllViewModels apelat
2026-12-07 18:46:58.960 | INFO  | [TurneuService] [ssfeh] CACHE HIT -> key="turnee_viewmodels_all"
2026-12-07 18:46:58.961 | INFO  | [TurneuService] [r0tlir] updateFromMvc(1) apelat
2026-12-07 18:46:58.961 | TRACE | [MemoryCacheService] Cache REMOVE_BY_PATTERN pattern="turnee_" -> 1 chei eliminate
2026-12-07 18:46:58.962 | INFO  | [TurneuService] [r0tlir] Cache invalidat pentru turnee (id=1) și înscrieri
2026-12-07 18:46:58.962 | INFO  | [TurneuService] [r0tlir] Turneu actualizat prin MVC id=1
```

---

## 3. Structura Fișierelor relevante pentru Laboratorul 11

```text
├── infrastructure/
│   ├── container.configurer.ts   <-- Înregistrare Singleton pentru cacheManager + DI
│   ├── memory-cache.service.ts   <-- Implementare MemoryCacheService (ICache)
│   └── logger.service.ts         <-- Configurare Winston + DailyRotateFile + LogManager
├── interfaces/
│   ├── cache.interface.ts        <-- Interfața ICache
│   ├── logger.interface.ts       <-- Interfața ILogger
│   └── index.ts
├── services/
│   ├── turneu.service.ts         <-- Cache + invalidare + logging pentru Turneu
│   └── inscriere.service.ts      <-- Cache + invalidare + logging pentru Înscrieri
├── turneu.controller.ts          <-- Logging & error handling MVC Turneu
├── turneu.api.controller.ts      <-- Logging & error handling API Turneu
├── inscriere.controller.ts       <-- Logging & error handling MVC Înscrieri
├── sponsor.controller.ts         <-- Logging & error handling Sponsori
├── notificare.controller.ts      <-- Logging & error handling Notificări
├── app.ts                        <-- Startup logging + rute Express
├── logs/                         <-- Generat automat la rulare (ignorat în Git)
│   ├── log.txt
│   └── log.YYYYMMDD.txt
└── LAB11.md                      <-- Rezumat tehnic Laborator 11
```

---

## 4. Cum se rulează aplicația

1. Instalează dependențele (dacă nu sunt deja instalate):
   ```bash
   npm install
   ```
2. Pornește serverul:
   ```bash
   npx tsx app.ts
   ```
3. Testează în browser sau Postman:
   - MVC Turnee: `http://localhost:3000/turnee`
   - MVC Înscrieri: `http://localhost:3000/inscrieri`
   - API Turnee: `http://localhost:3000/api/turnee`
   - Logurile se scriu automat în `logs/log.txt` și `logs/log.YYYYMMDD.txt`.
