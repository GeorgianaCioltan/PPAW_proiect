import express from 'express';
import { TurneuController } from './turneu.controller';
import { InscriereController } from './inscriere.controller';
import { TurneuApiController } from './turneu.api.controller';
import { SponsorController } from './sponsor.controller';
import { NotificareController } from './notificare.controller';

const app = express();

// Instanțiem controllerele
const turneuController = new TurneuController();
const inscriereController = new InscriereController();
const turneuApiController = new TurneuApiController();
const sponsorController = new SponsorController();
const notificareController = new NotificareController();

app.set('view engine', 'ejs');

// MIDDLEWARE
app.use(express.urlencoded({ extended: true })); // Pentru formulare EJS (Lab 5 si 6)
app.use(express.json()); // OBLIGATORIU PENTRU API (Lab 7) - Citește JSON din Postman

// ==========================================
// RUTE API (Laboratorul 7)
// ==========================================
app.get('/api/turnee', turneuApiController.getAll);
app.get('/api/turnee/:id', turneuApiController.getById);
app.post('/api/turnee', turneuApiController.create);
app.put('/api/turnee/:id', turneuApiController.update);

// Lab 9 - Exercitiul 2: SOFT DELETE - API endpoint DELETE pentru Turneu
app.delete('/api/turnee/:id', turneuApiController.softDelete);

// ==========================================
// RUTE MVC (Laboratoarele 5 și 6)
// ==========================================
app.get('/turnee', turneuController.index);
app.get('/turnee/create', turneuController.createGet);
app.post('/turnee/create', turneuController.createPost);
app.get('/turnee/edit/:id', turneuController.editGet);
app.post('/turnee/edit/:id', turneuController.editPost);
app.get('/turnee/details/:id', turneuController.details);

// Lab 9 - Exercitiul 2: SOFT DELETE - Rute MVC pentru stergerea logica a Turneului
app.get('/turnee/delete/:id', turneuController.deleteGet);
app.post('/turnee/delete/:id', turneuController.deletePost);

app.get('/inscrieri', inscriereController.index);
app.get('/inscrieri/create', inscriereController.createGet);
app.post('/inscrieri/create', inscriereController.createPost);

// Lab 9 - Exercițiul 2: Sponsori (Soft Delete - păstrare istoric financiar)
app.get('/sponsori', sponsorController.index);
app.get('/sponsori/create', sponsorController.createGet);
app.post('/sponsori/create', sponsorController.createPost);
app.get('/sponsori/delete/:id', sponsorController.deleteGet);
app.post('/sponsori/delete/:id', sponsorController.deletePost);

// Lab 9 - Exercițiul 1: Panou Notificări (Hard Delete - generate la crearea unui turneu)
app.get('/notificari', notificareController.index);
app.post('/notificari/delete/:id', notificareController.deletePost); // Hard Delete fizic din DB

app.get('/', (req, res) => res.redirect('/turnee'));

// ==========================================
// RUTE API DASHBOARD (Laborator 8)
// ==========================================
app.get('/api-dashboard', (req, res) => res.render('api-dashboard'));

app.listen(3000, () => {
    console.log('Server pornit pe portul 3000');
    console.log('-> Lab 9 Hard Delete (Sponsor): http://localhost:3000/sponsori');
    console.log('-> Lab 9 Soft Delete (Turneu) MVC: http://localhost:3000/turnee');
    console.log('-> Lab 9 Soft Delete (Turneu) API: DELETE http://localhost:3000/api/turnee/:id');
});
