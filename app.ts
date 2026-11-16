import express from 'express';
import { TurneuController } from './turneu.controller';
import { InscriereController } from './inscriere.controller';
import { TurneuApiController } from './turneu.api.controller';

const app = express();

// Instanțiem controllerele
const turneuController = new TurneuController();
const inscriereController = new InscriereController();
const turneuApiController = new TurneuApiController();

app.set('view engine', 'ejs');

// MIDDLEWARE
app.use(express.urlencoded({ extended: true })); // Pentru formulare EJS (Lab 5 si 6)
app.use(express.json()); // OBLIGATORIU PENTRU API (Lab 7) - Citește JSON din Postman

// ==========================================
// RUTE API (Laborator 7)
// ==========================================
app.get('/api/turnee', turneuApiController.getAll);
app.get('/api/turnee/:id', turneuApiController.getById);
app.post('/api/turnee', turneuApiController.create);
app.put('/api/turnee/:id', turneuApiController.update);

// ==========================================
// RUTE MVC (Laboratoarele 5 și 6)
// ==========================================
app.get('/turnee', turneuController.index);
app.get('/turnee/create', turneuController.createGet);
app.post('/turnee/create', turneuController.createPost);
app.get('/turnee/edit/:id', turneuController.editGet);
app.post('/turnee/edit/:id', turneuController.editPost);
app.get('/turnee/details/:id', turneuController.details);

app.get('/inscrieri', inscriereController.index);
app.get('/inscrieri/create', inscriereController.createGet);
app.post('/inscrieri/create', inscriereController.createPost);

app.get('/', (req, res) => res.redirect('/turnee'));

// ==========================================
// RUTE API DASHBOARD (Laborator 8)
// ==========================================
app.get('/api-dashboard', (req, res) => res.render('api-dashboard'));

app.listen(3000, () => {
    console.log('Server pornit pe portul 3000');
    console.log('-> API GET (Lab 7): http://localhost:3000/api/turnee');
});