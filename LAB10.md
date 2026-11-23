# Laborator 10 - Business Layer (Servicii), Dependency Injection (DI) & DTO Security

## Obiective Realizate conform cerințelor de laborator
1. **Nivelul Servicii (Business Layer)**: Implementat în folderul `services/` (`TurneuService` și `InscriereService`), situat între `Controllers` (Presentation Layer) și `Accessors` (Data Access Layer). Toată logica complexă a fost mutată aici.
2. **DTO (Data Transfer Objects) & Securitatea Datelor (Information Hiding)**: Folosirea DTO-urilor pentru a proteja câmpurile sensibile din baza de date și prevenirea atacurilor de tip *Mass Assignment / Over-Posting*.
3. **Interfețe & Constructor Injection**: S-au definit interfețele `ITurneuAccessor`, `IInscriereAccessor`, `ITurneuService`, `IInscriereService`, `INotificareAccessor`, `ISponsorAccessor`. Toate clasele utilizează injectarea dependențelor prin constructor pe baza interfețelor.
4. **DI Container (Infrastructură)**: S-a configurat containerul IoC cu pachetul `awilix` în `infrastructure/container.configurer.ts` și s-a integrat middleware de per-request scope în `app.ts`.

---

## 1. DTO (Data Transfer Objects) și Securitatea Datelor (Information Hiding)

### De ce este esențial DTO-ul și de ce „nu toată lumea trebuie să vadă anumite câmpuri”?
În arhitecturile enterprise cu baze de date relaționale (ORM precum Prisma):
- **Entitățile din baza de date** reflectă structura fizică a tabelelor. Ele conțin câmpuri tehnice, chei străine, flag-uri interne sau date confidențiale (de exemplu: `IsDeleted` pentru soft delete, `JocId`, id-uri interne, timestamp-uri de audit etc.).
- **Problema de securitate (Information Disclosure):** Dacă un controller ar returna direct entitatea din baza de date, clienții externi (browser, Postman, utilizatori) ar vedea detalii interne ale bazei de date (precum `IsDeleted: false` sau relații brute).
- **Problema de integritate (Over-Posting / Mass Assignment):** Dacă un controller ar primi direct `req.body` și l-ar trimite în baza de date, un utilizator rău-intenționat ar putea trimite câmpuri nesanitizate (cum ar fi forțarea `IsDeleted: true` sau manipularea id-urilor de sistem).

### Rolul Nivelului de Servicii (Business Layer) și al DI în raport cu DTO-urile
- **Maparea are loc exclusiv în Business Layer**: Nici Controller-ul, nici Accessor-ul nu decid ce câmpuri sunt expuse. Serviciul de Business (`TurneuService`, `InscriereService`), injectat prin Dependency Injection, acționează ca un filtru de securitate și transformă entitățile brute în DTO-uri:
  - **Output DTO (`TurneuApiDto`)**: Conține exclusiv câmpurile necesare afișării (`id_turneu`, `nume_complet`, `taxa_formatata`, `status_curent`). Câmpul tehnic `IsDeleted` este complet ascuns.
  - **Input DTO (`CreateTurneuDto`, `UpdateTurneuDto`)**: Restricționează payload-ul acceptat doar la proprietățile permise, garantând că utilizatorul nu poate altera câmpuri de sistem.

```typescript
// Exemplu din turneu.dto.ts
export class TurneuApiDto {
    id_turneu: number;
    nume_complet: string;
    taxa_formatata: string;
    status_curent: string;

    constructor(id: number, nume: string, taxa: any, status: string) {
        this.id_turneu = id;
        this.nume_complet = `Turneu: ${nume}`;
        this.taxa_formatata = `${Number(taxa)} RON`;
        this.status_curent = status || 'Necunoscut';
        // IsDeleted, JocId și alte câmpuri interne din DB NU sunt expuse clientului!
    }
}
```

---

## 2. Cum se comută între SINGLETON, SCOPED și TRANSIENT

În fișierul `infrastructure/container.configurer.ts`, durata de viață a serviciilor de business este controlată prin constanta `CURRENT_LIFETIME`:

```typescript
// Fișier: infrastructure/container.configurer.ts

import { createContainer, asClass, asValue, Lifetime, AwilixContainer } from 'awilix';

/**
 * CONFIGURARE LIFETIME PENTRU SERVICII (Laboratorul 10 - Exercițiul 3)
 * 
 * Schimbați valoarea de mai jos pentru a comuta durata de viață:
 */
export const CURRENT_LIFETIME = Lifetime.SCOPED; // <-- AICI SE MODIFICĂ!
// Opțiuni posibile:
// export const CURRENT_LIFETIME = Lifetime.SINGLETON;
// export const CURRENT_LIFETIME = Lifetime.SCOPED;
// export const CURRENT_LIFETIME = Lifetime.TRANSIENT;
```

În interiorul metodei `configureContainer()`, serviciile sunt înregistrate dinamic folosind `.setLifetime(serviceLifetime)`:

```typescript
// 3. Business Layer (Services) - Subiectul Exercițiului 3
container.register({
  turneuService: asClass(TurneuService).setLifetime(serviceLifetime),
  inscriereService: asClass(InscriereService).setLifetime(serviceLifetime)
});
```

Iar în `app.ts`, fiecare cerere HTTP primește un Scope dedicat prin middleware-ul:

```typescript
// Per-request scope middleware (esențial pentru Lifetime.SCOPED)
app.use((req, res, next) => {
    (req as any).scope = container.createScope();
    next();
});

// Rezolvarea controllerelor din scope-ul cererii
function resolveController<T>(req: express.Request, name: string): T {
    const scope = (req as any).scope || container;
    return scope.resolve(name) as T;
}
```

---

## 3. Diferențele dintre cele 3 Durate de Viață (Lifetimes)

| Durată de Viață (Lifetime) | Descriere & Comportament | Când se utilizează în producție |
| :--- | :--- | :--- |
| **SINGLETON** | Se creează o **singură instanță** a clasei pentru întreaga durată de viață a aplicației (de la pornirea serverului până la oprire). Toate cererile HTTP și toate clasele dependente primesc aceeași referință în memorie. | Recomandat pentru servicii *stateless*, clienți de baze de date (`PrismaClient`), servicii de configurare, cache în memorie sau logger-e. |
| **SCOPED** | Se creează o **singură instanță pe durata unei cereri HTTP** (per request). Toate componentele implicate în procesarea aceleiași cereri folosesc aceeași instanță. Când vine o cerere HTTP nouă, se creează un nou scope și o nouă instanță. | Recomandat pentru servicii de business (cum ar fi `TurneuService`), unit-of-work, gestionarea contextului utilizatorului autentificat din cerere sau tranzacții per request. |
| **TRANSIENT** | Se creează o **instanță nouă de fiecare dată când serviciul este cerut/rezolvat** din container. Dacă același request are nevoie de serviciu în două locuri diferite, se vor crea două instanțe distincte. | Recomandat pentru obiecte utilitare ușoare, fără stare internă, care nu păstrează conexiuni sau date între apeluri consecutive. |

---

## 4. Comportament Observat în Consolă (`instanceId`)

În constructorul clasei `TurneuService` (`services/turneu.service.ts`), se generează un identificator unic scurt și se afișează mesaje în consolă:

```typescript
this.instanceId = Math.random().toString(36).substring(7);
console.log(`[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "${this.instanceId}"`);
```

La apelul fiecărei metode din serviciu se afișează de asemenea prefixul:
```typescript
console.log(`[TurneuService:${this.instanceId}] <NumeMetoda> apelat`);
```

### Caz 1: `Lifetime.SINGLETON`
La pornirea serverului și realizarea a 3 cereri consecutive (ex. 3 refresh-uri în browser la `http://localhost:3000/turnee`):

```text
[DI Container] Configurare container cu Service Lifetime = SINGLETON
[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "k8m2px"
[TurneuService:k8m2px] getAllViewModels apelat
[TurneuService:k8m2px] getAllViewModels apelat
[TurneuService:k8m2px] getAllViewModels apelat
```
> **Observație:** `instanceId` rămâne **identic** (`"k8m2px"`) la toate request-urile. Instanța a fost creată o singură dată.

---

### Caz 2: `Lifetime.SCOPED`
La realizarea a 3 cereri consecutive (3 refresh-uri în browser la `http://localhost:3000/turnee`):

```text
[DI Container] Configurare container cu Service Lifetime = SCOPED
[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "a9x4yt"
[TurneuService:a9x4yt] getAllViewModels apelat

[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "w2p1qz"
[TurneuService:w2p1qz] getAllViewModels apelat

[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "m7b5er"
[TurneuService:m7b5er] getAllViewModels apelat
```
> **Observație:** Pentru fiecare request HTTP separat se creează un nou `TurneuService` cu un `instanceId` nou (`"a9x4yt"`, `"w2p1qz"`, `"m7b5er"`). Dacă în cadrul aceleiași cereri am fi rezolvat serviciul în mai multe locuri, `instanceId`-ul ar fi fost același pe durata acelei cereri.

---

### Caz 3: `Lifetime.TRANSIENT`
La fiecare rezolvare / injectare se produce o instanțiere nouă:

```text
[DI Container] Configurare container cu Service Lifetime = TRANSIENT
[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "j3r8bc"
[TurneuService:j3r8bc] getAllViewModels apelat

[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "f9d2sa"
[TurneuService:f9d2sa] getAllViewModels apelat
```
> **Observație:** De fiecare dată când este solicitată rezolvarea lui `turneuService`, containerul invocă din nou constructorul clasei, obținându-se instanțe distincte.

---

## 5. Structura Arhitecturală a Proiectului Refactorizat

```
├── infrastructure/
│   └── container.configurer.ts          <-- Configurare Awilix IoC Container & Lifetimes
├── interfaces/
│   ├── turneu.service.interface.ts      <-- ITurneuService
│   ├── inscriere.service.interface.ts   <-- IInscriereService
│   ├── turneu.accessor.interface.ts     <-- ITurneuAccessor
│   ├── inscriere.accessor.interface.ts  <-- IInscriereAccessor
│   ├── notificare.accessor.interface.ts <-- INotificareAccessor
│   ├── sponsor.accessor.interface.ts    <-- ISponsorAccessor
│   └── index.ts
├── services/                            <-- BUSINESS LAYER (Nivelul Servicii)
│   ├── turneu.service.ts                <-- Toată logica de business, mapare DTO/ViewModel, soft delete
│   └── inscriere.service.ts             <-- Logica de business pentru înscrieri și formulare
├── turneu.dto.ts                        <-- DTO-uri pentru filtrare și securitate (Information Hiding)
├── inscriere.dto.ts                     <-- DTO-uri pentru înscrieri
├── turneu.accessor.ts                   <-- DATA ACCESS LAYER (implementează ITurneuAccessor)
├── inscriere.accesor.ts                 <-- DATA ACCESS LAYER (implementează IInscriereAccessor)
├── notificare.accessor.ts               <-- DATA ACCESS LAYER (implementează INotificareAccessor)
├── sponsor.accessor.ts                  <-- DATA ACCESS LAYER (implementează ISponsorAccessor)
├── turneu.controller.ts                 <-- PRESENTATION LAYER (apelează doar ITurneuService)
├── turneu.api.controller.ts             <-- PRESENTATION LAYER (apelează doar ITurneuService)
├── inscriere.controller.ts              <-- PRESENTATION LAYER (apelează doar IInscriereService)
├── sponsor.controller.ts                <-- PRESENTATION LAYER (constructor injection)
├── notificare.controller.ts             <-- PRESENTATION LAYER (constructor injection)
├── app.ts                               <-- Rutele existente intacte + DI per-request scope
└── LAB10_DI_LIFETIMES.md                <-- Documentația de laborator pentru Classroom
```

Comanda de rulare a aplicației:
```bash
npx tsx app.ts
```
