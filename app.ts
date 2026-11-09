import express from 'express';
import { TurneuController } from './turneu.controller';
import { InscriereController } from './inscriere.controller';

const app = express();

// Instanțiem controllerele
const turneuController = new TurneuController();
const inscriereController = new InscriereController();

// 1. Configurăm Express să folosească EJS pentru interfață
app.set('view engine', 'ejs');

// 2. Permitem citirea datelor din formularele HTML (metoda POST)
app.use(express.urlencoded({ extended: true }));

// ==========================================
// RUTE LABORATOR 5 - Gestionare Turnee
// ==========================================
app.get('/turnee', turneuController.index);
app.get('/turnee/create', turneuController.createGet);
app.post('/turnee/create', turneuController.createPost);
app.get('/turnee/edit/:id', turneuController.editGet);
app.post('/turnee/edit/:id', turneuController.editPost);
app.get('/turnee/details/:id', turneuController.details);

// ==========================================
// RUTE LABORATOR 6 - Administrare Subscripții
// ==========================================
app.get('/inscrieri', inscriereController.index);
app.get('/inscrieri/create', inscriereController.createGet);
app.post('/inscrieri/create', inscriereController.createPost);

// Redirecționăm pagina principală către lista de turnee
app.get('/', (req, res) => res.redirect('/turnee'));

// 3. Pornim serverul pe portul 3000
app.listen(3000, () => {
    console.log('Server pornit cu succes!');
    console.log('-> Pentru Turnee (Lab 5): http://localhost:3000/turnee');
    console.log('-> Pentru Inscrieri (Lab 6): http://localhost:3000/inscrieri');
});