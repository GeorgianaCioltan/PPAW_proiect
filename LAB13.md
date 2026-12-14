# Laborator 13 — Arhitecturi bazate pe Evenimente și Cozi de Mesaje (Pub/Sub & RabbitMQ)

**Proiect:** CLUTCH — Platformă de organizare a turneelor de jocuri video  
**Stivă tehnică:** Node.js, TypeScript, Express v5, Prisma ORM, Awilix DI, Winston, `amqplib` (RabbitMQ)

---

## 1. Evenimentul și Comanda alese + Justificare (Exercițiul 6.1)

### Evenimentul: `TurneuActualizat` (`shared/messages/turneu-actualizat.event.ts`)
- **Payload:** `{ TurneuId: number }`
- **Declanșator:** `TurneuService.updateTurneuInternal()` (atât prin `PUT /api/turnee/:id`, cât și prin `POST /turnee/edit/:id`), **după** salvarea cu succes în PostgreSQL.
- **Justificare (de ce este un eveniment):**
  - Descrie **un fapt deja petrecut** în domeniu, motiv pentru care este denumit la **timpul trecut** (`TurneuActualizat`).
  - Conține doar datele minime necesare consumatorilor (`TurneuId`).
  - Publicatorul (`TurneuService`) nu știe câți consumatori există și nu depinde de acțiunile lor independente: invalidarea cache-ului (`TurneuCacheEventConsumer` in-process sau `TurneuEventsSubscriber` prin RabbitMQ fanout), scrierea jurnalului de audit (`TurneuAuditConsumer` -> `logs/audit.log`) și generarea notificării (`TurneuNotificareConsumer` -> tabela `Notificare`).
  - Fiecare consumator are o singură responsabilitate, iar `EventPublisher` izolează excepțiile astfel încât eroarea unui consumator este logată fără a-i opri pe ceilalți.

### Comanda: `TrimiteEmailConfirmareInscriere` (`shared/messages/trimite-email-confirmare-inscriere.command.ts`)
- **Payload:** `{ InscriereId, TurneuId, NumeTurneu, Username, Email, TaxaFinala, SimulareEroare }`
- **Declanșator:** `InscriereService.createInscriere()` (atât prin formularul MVC `POST /inscrieri/create`, cât și prin API `POST /api/inscrieri`), **după** salvarea înscrierii în PostgreSQL.
- **Justificare (de ce este o comandă):**
  - Exprimă **o intenție / o sarcină de executat** asincron, motiv pentru care este denumită la **imperativ** (`TrimiteEmailConfirmareInscriere`).
  - Trimiterea emailului de confirmare este o operație lentă care nu trebuie să blocheze răspunsul HTTP către utilizator.
  - Spre deosebire de un eveniment (broadcast către toți abonații), comanda trebuie procesată **o singură dată**, de către **un singur Worker** disponibil din pool (`worker/inscriere-worker.ts`), prin coada durabilă `comenzi.inscriere` cu mesaje persistente (`persistent: true`) și Dead Letter Queue (`comenzi.inscriere.dlq`).

---

## 2. Capturi din Interfața de Administrare RabbitMQ (Exercițiul 6.2)

> [!IMPORTANT]
> Pe stația curentă nu a fost instalat/pornit încă Docker Desktop sau RabbitMQ Server.  
> După pornirea brokerului RabbitMQ (`docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:management`) și rularea scenariilor din secțiunea 5, salvați cele 3 capturi de ecran din `http://localhost:15672` (`guest` / `guest`) în `docs/screenshots/` cu numele de mai jos:

1. **Coada de comenzi (`Queues -> comenzi.inscriere`):**
   - Fișier așteptat: `docs/screenshots/1-queues-comenzi-inscriere.png`
   - Verifică: coadă durabilă (`D`), mesaje `Ready` / `Unacked` / `Total` când Worker-ul este oprit sau în procesare.
2. **Dead Letter Exchange & DLQ (`Queues -> comenzi.inscriere.dlq` & `comenzi.dlx`):**
   - Fișier așteptat: `docs/screenshots/2-dlq-comenzi-inscriere.png`
   - Verifică: mesajul respins (`nack` cu `requeue: false`) din `comenzi.inscriere` ajunge în `comenzi.inscriere.dlq` prin exchange-ul `comenzi.dlx`.
3. **Exchange-ul Fanout și legăturile multi-instanță (`Exchanges -> evenimente.turnee -> Bindings`):**
   - Fișier așteptat: `docs/screenshots/3-exchange-fanout-bindings.png`
   - Verifică: exchange de tip `fanout` cu **două cozi exclusive temporare** (`amq.gen-...`) legate simultan când rulează cele două instanțe (`:3000` și `:3001`).

---

## 3. Răspunsuri la Întrebările din Exercițiile 2 și 3 (Exercițiul 6.3)

### Întrebări Exercițiul 2 (Message Queue cu RabbitMQ)

1. **Porniți două instanțe ale Worker-ului și trimiteți 6 comenzi. Cum se împart mesajele între cele două instanțe (competing consumers)?**
   - RabbitMQ distribuie mesajele în regim **round-robin** combinat cu limitarea `prefetch(1)` (**Competing Consumers**): fiecare mesaj este livrat **unui singur Worker**, nu ambilor.
   - Cu 2 instanțe de Worker pornite și `prefetch(1)`, cele 6 comenzi se împart echilibrat (câte 3 comenzi procesate de fiecare Worker, în paralel, reducând timpul total de la ~12 secunde la ~6 secunde pentru un delay de 2s/mesaj). Dacă un Worker este ocupat cu mesajul curent, brokerul nu îi trimite alt mesaj până nu primește `ack`.

2. **Opriți ambele instanțe și trimiteți câteva comenzi. Ce vedeți în interfața de administrare (`Queues -> comenzi.inscriere`)? Ce se întâmplă când reporniți un Worker?**
   - În interfața de administrare, la `Queues -> comenzi.inscriere`, coloana **Consumers** apare `0`, **Unacked** este `0`, iar **Ready** (și **Total**) crește cu exact numărul de comenzi trimise.
   - Deoarece coada este declarată `durable: true` și mesajele sunt publicate cu `persistent: true`, comenzile rămân stocate în siguranță în broker (inclusiv la repornirea RabbitMQ).
   - Imediat ce repornește un Worker, acesta se conectează la coadă și preia pe rând toate mesajele acumulate (`prefetch: 1`), procesându-le și confirmându-le până când coada revine la `0 Ready`.

3. **Opriți un Worker în timpul procesării unui mesaj (înainte de `ack`). Ce se întâmplă cu mesajul respectiv?**
   - Deoarece Worker-ul folosește confirmare manuală (`noAck: false`), în timpul procesării mesajul trece în starea **Unacked** (`1`).
   - Dacă Worker-ul este oprit brusc înainte de apelul `channel.ack(msg)`, RabbitMQ detectează închiderea conexiunii/canalului fără confirmare și **reintroduсе automat mesajul în coadă** (revine în `Ready` cu `redelivered = true`), livrându-l imediat altui Worker activ (sau păstrându-l până la reconectarea unui Worker). Astfel, comanda nu se pierde.
   - Dacă procesarea eșuează intenționat sau mesajul este invalid (`SimulareEroare: true` / JSON corupt), Worker-ul apelează `channel.nack(msg, false, false)` (`requeue: false`), iar RabbitMQ mută mesajul prin Dead Letter Exchange `comenzi.dlx` în coada `comenzi.inscriere.dlq`.

---

### Întrebări Exercițiul 3 (Publish/Subscribe prin RabbitMQ — Fanout)

1. **Ce se întâmplă dacă ambele instanțe folosesc aceeași coadă, cu nume fix? Care este legătura cu Exercițiul 2?**
   - Dacă ambele instanțe web (`:3000` și `:3001`) s-ar abona la aceeași coadă cu nume fix, ele ar funcționa ca **Competing Consumers** (exact modelul din Exercițiul 2): RabbitMQ ar livra evenimentul `TurneuActualizat` **doar uneia dintre cele două instanțe** (alternativ).
   - Cealaltă instanță nu ar primi notificarea și ar continua să servească date vechi (*stale data*) din propriul `MemoryCacheService` până la expirarea TTL-ului. De aceea, în Publish/Subscribe fiecare instanță trebuie să își declare propria coadă exclusivă, temporară, legată la exchange-ul `fanout`.

2. **De ce aici am folosit `autoAck: true` (`noAck: true`), iar la Exercițiul 2 `autoAck: false` (`noAck: false`)? Ce garanție de livrare (`at-most-once` sau `at-least-once`) obținem în fiecare caz?**
   - **Exercițiul 2 (`noAck: false` / confirmare manuală):** obținem garanția **`at-least-once`**. Mesajul rămâne protejat în broker până când Worker-ul finalizează efectiv operația și trimite `ack`. Dacă Worker-ul cade la mijloc, mesajul este relivrat (consumatorul nu pierde comenzi).
   - **Exercițiul 3 (`noAck: true` / confirmare automată la livrare):** obținem garanția **`at-most-once`**. Brokerul marchează mesajul livrat imediat ce îl trimite către coada instanței; dacă o instanță web este oprită sau pică, coada ei temporară (`exclusive: true, autoDelete: true`) se șterge automat (împreună cu cache-ul ei din RAM, care oricum dispare odată cu procesul, iar la repornire instanța pornește cu cache gol). Astfel nu se acumulează cozi și mesaje orfane în RabbitMQ pentru instanțe oprite.

---

## 4. Tabel Comparativ: Message Queue vs. Publish/Subscribe (Exercițiul 6.4)

| Criteriu | Message Queue (Exercițiul 2) | Publish/Subscribe prin Broker (Exercițiul 3) |
| :--- | :--- | :--- |
| **Tip mesaj & denumire** | **Comandă** la imperativ (`TrimiteEmailConfirmareInscriere`) | **Eveniment** la timpul trecut (`TurneuActualizat`) |
| **Scop** | Delegarea unei sarcini asincrone lente către un Worker separat | Notificarea tuturor instanțelor despre un fapt deja petrecut (invalidare cache) |
| **Destinatari per mesaj** | **1 din N** consumatori (*Competing Consumers*, distribuție round-robin) | **Toți N** abonații (*Broadcast* prin exchange `fanout`) |
| **Topologie RabbitMQ** | Exchange implicit (`""`) -> coadă fixă `durable: true` (`comenzi.inscriere`) + `comenzi.dlx` / `comenzi.inscriere.dlq` | Exchange `fanout` (`evenimente.turnee`) -> câte o coadă `exclusive: true, autoDelete: true` per instanță |
| **Confirmare & Garanție** | `noAck: false` (manual `ack` / `nack`) + `prefetch(1)` -> **`at-least-once`** | `noAck: true` (auto-ack la livrare) -> **`at-most-once`** |
| **Comportament la oprirea consumatorilor** | Mesajele persistente rămân în coadă (`Ready`) până pornește un Worker | Cozile temporare se șterg automat la oprirea instanței; evenimentele noi nu se acumulează pentru instanțe moarte |

---

## 5. Adaptarea în Proiect & Comenzi de Verificare

### Structura adăugată în proiect
- **Contracte partajate (echivalent Class Library):** `shared/messages/` (`TurneuActualizat`, `TrimiteEmailConfirmareInscriere`) și `shared/rabbitmq/` (`RABBITMQ_EXCHANGES`, `RABBITMQ_QUEUES`, `setupInscriereQueueTopology`, `setupTurneeFanoutExchange`).
- **Event Pub/Sub in-process & Fanout:** `interfaces/events.interface.ts`, `infrastructure/events/` (`EventPublisher`, `ConsumerService`, `AuditService`, `TurneuCacheEventConsumer`, `TurneuAuditConsumer`, `TurneuNotificareConsumer`, `TurneuUpdatedForwarder`, `TurneuEventsSubscriber`).
- **Messaging RabbitMQ & Worker:** `interfaces/rabbitmq.interface.ts`, `infrastructure/messaging/` (`RabbitMqConnectionManager`, `CommandSender`), `worker/inscriere-worker.ts` (Console App separată), `scripts/send-demo-commands.ts`.
- **Integrare DI & Servicii:** `infrastructure/container.configurer.ts` (suportă `EVENT_PUBSUB_MODE=inprocess` pentru Ex. 1 și `EVENT_PUBSUB_MODE=broker` implicit pentru Ex. 3), `services/turneu.service.ts`, `services/inscriere.service.ts`, `inscriere.api.controller.ts`, `app.ts` (`--port=3001` suportat nativ pe Windows).

### Pașii de rulare și testare cu RabbitMQ local
1. **Pornire RabbitMQ Management cu Docker Desktop:**
   ```powershell
   docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:management
   ```
   Interfața web este disponibilă la `http://localhost:15672` (`guest` / `guest`).
2. **Testare Exercițiul 2 (2 Workeri + 6 comenzi + DLQ):**
   - Terminal 1 & 2: `npm run worker` (două instanțe separate).
   - Terminal 3: `npm run demo:commands -- --count=6 --dlq` (trimite 6 comenzi valide + 1 comandă cu `SimulareEroare=true` care ajunge în `comenzi.inscriere.dlq`), sau trimiteți înscrieri din `/inscrieri/create` ori `POST /api/inscrieri`.
3. **Testare Exercițiul 3 (2 instanțe web + RabbitMQ Fanout):**
   - Terminal 1: `npm run dev` (pornește pe `http://localhost:3000`).
   - Terminal 2: `npm run dev:instance2` (pornește pe `http://localhost:3001`).
   - Încărcați `GET http://localhost:3001/api/turnee/1` (populează cache-ul instanței 2), modificați turneul `1` pe instanța 1 (`PUT http://localhost:3000/api/turnee/1` sau `/turnee/edit/1`), apoi reîncărcați `GET http://localhost:3001/api/turnee/1` — instanța 2 întoarce datele actualizate deoarece și-a invalidat cache-ul prin fanout.
4. **Testare automată (offline / CI):**
   ```powershell
   npm run typecheck
   npm run build
   npm test
   ```
