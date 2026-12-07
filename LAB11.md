# Laborator 11 - Cache în Memorie (MemoryCache) & Loguri în Aplicație

## Obiective Realizate (adaptate la Node.js / TypeScript / Express / Prisma / Awilix)
1. **Cache în memorie (`MemoryCacheService` + `ICache`)**: Implementat în `infrastructure/memory-cache.service.ts` și `interfaces/cache.interface.ts`, înregistrat ca `Lifetime.SINGLETON` în containerul IoC `awilix` (`infrastructure/container.configurer.ts`) și injectat prin constructor în nivelul Servicii (`TurneuService`, `InscriereService`).
2. **Invalidare cache la modificări (`add`, `update`, `delete`)**: La orice creare, actualizare sau ștergere logică (`softDelete`), cheile de cache afectate sunt resetate automat (`remove` + `removeByPattern`).
3. **Sistem de loguri (`LogManager` + `winston` / `winston-daily-rotate-file`)**: Configurat în `infrastructure/logger.service.ts` după modelul `NLog.config` din laborator (fișier `logs/log.txt` + arhivare/rotație zilnică `logs/log.YYYYMMDD.txt` + ieșire în consolă) și integrat cu `try/catch` în servicii și controllere.

---

## 1. Adaptarea `MemoryCacheService` din C# în TypeScript

| Concept din Laborator 11 (C#) | Echivalent implementat în proiect (TypeScript) |
| :--- | :--- |
| `ICache` | `interfaces/cache.interface.ts` (`get`, `set`, `isSet`, `remove`, `removeByPattern`, `clear`) |
| `System.Runtime.Caching.MemoryCache.Default` | `MemoryCacheService.sharedCache` (`Map<string, CacheEntry>`) + înregistrare `.singleton()` în Awilix |
| `BinaryFormatter` + `MemoryStream` | Serializare / deserializare JSON (`JSON.stringify` / `JSON.parse`) — izolează referințele din memorie fără a cere atributul `[Serializable]` |
| `CacheItemPolicy.AbsoluteExpiration` | `Date.now() + ttlMinutes * 60 * 1000` (implicit 60 minute, verificat în `isSet`) |
| `ContainerConfigurer` (Autofac) | `ContainerConfigurer` (`awilix`) cu `cacheManager: asClass(MemoryCacheService).singleton()` |

### Chei de cache utilizate în Business Layer (`services/`)
- **`TurneuService`**:
  - `turnee_viewmodels_all` -> lista pentru `/turnee` (`getAllViewModels`)
  - `turneu_viewmodel_<id>` -> detalii pentru `/turnee/details/:id` și `/turnee/delete/:id`
  - `turneu_raw_<id>` -> date pentru formularul `/turnee/edit/:id`
  - `turnee_apidtos_all` -> lista DTO pentru `GET /api/turnee`
  - `turneu_apidto_<id>` -> DTO individual pentru `GET /api/turnee/:id`
  - **Resetare cache**: la `createFromMvc`, `createFromApi`, `updateFromMvc`, `updateFromApi`, `softDelete` se apelează `invalidateTurneuCache(id)` care șterge `turnee_*`, `inscrieri_*` și cheile individuale ale turneului modificat.
- **`InscriereService`**:
  - `inscrieri_all` -> lista înscrierilor pentru `/inscrieri`
  - `inscrieri_create_options` -> opțiunile dropdown pentru `/inscrieri/create`
  - **Resetare cache**: la `createInscriere` se apelează `removeByPattern('inscrieri_')`.

---

## 2. Adaptarea sistemului de loguri (`NLog` -> `Winston`)

| Concept din Laborator 11 (`NLog`) | Echivalent implementat în proiect |
| :--- | :--- |
| Pachet `NLog.Extensions.Logging` | Pachetele `winston` și `winston-daily-rotate-file` |
| `NLog.config` (`fileName="log.txt"`, `archiveEvery="Day"`, `archiveDateFormat="yyyyMMdd"`, `minlevel="Trace"`) | `infrastructure/logger.service.ts` (`logs/log.txt`, `logs/log.%DATE%.txt` cu `datePattern: 'YYYYMMDD'`, nivel minim `trace`) |
| `LogManager.GetCurrentClassLogger()` | `LogManager.getCurrentClassLogger('NumeClasa')` |
| `logger.Error(exception, "...")` în `try / catch` | `this.logger.error(error, 'Error on ...')` în servicii și controllere |

### Unde sunt plasate logurile
- **Servicii** (`services/turneu.service.ts`, `services/inscriere.service.ts`): `CACHE HIT`, `CACHE MISS`, invalidări cache, operații `create` / `update` / `softDelete` și erori DB în `try / catch`.
- **Cache** (`infrastructure/memory-cache.service.ts`): `SET`, `EXPIRED`, `REMOVE`, `REMOVE_BY_PATTERN`, `CLEAR`.
- **Controllere** (`turneu.controller.ts`, `turneu.api.controller.ts`, `inscriere.controller.ts`, `sponsor.controller.ts`, `notificare.controller.ts`): rute apelate, avertismente `404` și erori capturate în `try / catch`.
- **Infrastructură & Pornire** (`infrastructure/container.configurer.ts`, `app.ts`): configurare DI container și pornirea serverului.

---

## 3. Comanda de rulare
```bash
npx tsx app.ts
```
Fișierele de log sunt generate automat în folderul `logs/` (`logs/log.txt` și `logs/log.YYYYMMDD.txt`).
