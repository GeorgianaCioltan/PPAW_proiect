import express from 'express';
import { ContainerConfigurer } from './infrastructure/container.configurer';
import { LogManager } from './infrastructure/logger.service';
import { TurneuController } from './turneu.controller';
import { InscriereController } from './inscriere.controller';
import { TurneuApiController } from './turneu.api.controller';
import { SponsorController } from './sponsor.controller';
import { NotificareController } from './notificare.controller';

const app = express();
const logger = LogManager.getCurrentClassLogger('App');

// ==========================================
// CONFIGURARE DEPENDENCY INJECTION (Laborator 10)
// ==========================================
const container = ContainerConfigurer.configureContainer();

// Per-request scope middleware (esențial pentru Lifetime.SCOPED)
app.use((req, res, next) => {
    (req as any).scope = container.createScope();
    next();
});

// Helper pentru rezolvarea Controller-ului din Scope-ul cererii curente
function resolveController<T>(req: express.Request, name: string): T {
    const scope = (req as any).scope || container;
    return scope.resolve(name) as T;
}

app.set('view engine', 'ejs');

// MIDDLEWARE
app.use(express.urlencoded({ extended: true })); // Pentru formulare EJS (Lab 5 si 6)
app.use(express.json()); // OBLIGATORIU PENTRU API (Lab 7) - Citește JSON din Postman

// ==========================================
// RUTE API (Laboratorul 7)
// ==========================================
app.get('/api/turnee', (req, res) => resolveController<TurneuApiController>(req, 'turneuApiController').getAll(req, res));
app.get('/api/turnee/:id', (req, res) => resolveController<TurneuApiController>(req, 'turneuApiController').getById(req, res));
app.post('/api/turnee', (req, res) => resolveController<TurneuApiController>(req, 'turneuApiController').create(req, res));
app.put('/api/turnee/:id', (req, res) => resolveController<TurneuApiController>(req, 'turneuApiController').update(req, res));

// Lab 9 - Exercitiul 2: SOFT DELETE - API endpoint DELETE pentru Turneu
app.delete('/api/turnee/:id', (req, res) => resolveController<TurneuApiController>(req, 'turneuApiController').softDelete(req, res));

// ==========================================
// RUTE MVC (Laboratoarele 5 și 6)
// ==========================================
app.get('/turnee', (req, res) => resolveController<TurneuController>(req, 'turneuController').index(req, res));
app.get('/turnee/create', (req, res) => resolveController<TurneuController>(req, 'turneuController').createGet(req, res));
app.post('/turnee/create', (req, res) => resolveController<TurneuController>(req, 'turneuController').createPost(req, res));
app.get('/turnee/edit/:id', (req, res) => resolveController<TurneuController>(req, 'turneuController').editGet(req, res));
app.post('/turnee/edit/:id', (req, res) => resolveController<TurneuController>(req, 'turneuController').editPost(req, res));
app.get('/turnee/details/:id', (req, res) => resolveController<TurneuController>(req, 'turneuController').details(req, res));

// Lab 9 - Exercitiul 2: SOFT DELETE - Rute MVC pentru stergerea logica a Turneului
app.get('/turnee/delete/:id', (req, res) => resolveController<TurneuController>(req, 'turneuController').deleteGet(req, res));
app.post('/turnee/delete/:id', (req, res) => resolveController<TurneuController>(req, 'turneuController').deletePost(req, res));

app.get('/inscrieri', (req, res) => resolveController<InscriereController>(req, 'inscriereController').index(req, res));
app.get('/inscrieri/create', (req, res) => resolveController<InscriereController>(req, 'inscriereController').createGet(req, res));
app.post('/inscrieri/create', (req, res) => resolveController<InscriereController>(req, 'inscriereController').createPost(req, res));

// Lab 9 - Exercițiul 2: Sponsori (Soft Delete - păstrare istoric financiar)
app.get('/sponsori', (req, res) => resolveController<SponsorController>(req, 'sponsorController').index(req, res));
app.get('/sponsori/create', (req, res) => resolveController<SponsorController>(req, 'sponsorController').createGet(req, res));
app.post('/sponsori/create', (req, res) => resolveController<SponsorController>(req, 'sponsorController').createPost(req, res));
app.get('/sponsori/delete/:id', (req, res) => resolveController<SponsorController>(req, 'sponsorController').deleteGet(req, res));
app.post('/sponsori/delete/:id', (req, res) => resolveController<SponsorController>(req, 'sponsorController').deletePost(req, res));

// Lab 9 - Exercițiul 1: Panou Notificări (Hard Delete - generate la crearea unui turneu)
app.get('/notificari', (req, res) => resolveController<NotificareController>(req, 'notificareController').index(req, res));
app.post('/notificari/delete/:id', (req, res) => resolveController<NotificareController>(req, 'notificareController').deletePost(req, res)); // Hard Delete fizic din DB

app.get('/', (req, res) => res.redirect('/turnee'));

// ==========================================
// RUTE API DASHBOARD (Laborator 8)
// ==========================================
app.get('/api-dashboard', (req, res) => res.render('api-dashboard'));

const PORT = 3000;
app.listen(PORT, () => {
    logger.info(`Server pornit pe portul ${PORT}`);
    logger.info('Lab 11 MemoryCache & Winston Logging activat!');
    console.log(`Server pornit pe portul ${PORT}`);
    console.log(`-> Lab 10 Business Layer & DI Container activat!`);
    console.log(`-> Lab 11 MemoryCache & Logging (logs/log.txt + rotație zilnică) activat!`);
    console.log(`-> Lab 9 Hard Delete (Sponsor): http://localhost:${PORT}/sponsori`);
    console.log(`-> Lab 9 Soft Delete (Turneu) MVC: http://localhost:${PORT}/turnee`);
    console.log(`-> Lab 9 Soft Delete (Turneu) API: DELETE http://localhost:${PORT}/api/turnee/:id`);
});
