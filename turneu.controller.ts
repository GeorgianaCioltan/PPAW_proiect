import { Request, Response } from 'express';
import { TurneuAccessor } from './turneu.accessor';
import { TurneuViewModel } from './turneu.model';
import { NotificareAccessor } from './notificare.accessor';

const accessor = new TurneuAccessor();
const notificareAccessor = new NotificareAccessor();

export class TurneuController {
  
  // 1. INDEX - Afișează toate turneele (Exercitiul 2: exclude turneele cu IsDeleted = true)
  async index(req: Request, res: Response) {
    const turnee = await accessor.getAll();
    // Mapare către ViewModel
    const viewModels = turnee.map(t => new TurneuViewModel(t.Id, t.NumeTurneu, Number(t.TaxaStandardInscriere), t.Status || ''));
    res.render('index', { turnee: viewModels });
  }

  // 2. DETAILS - Afișează detalii pentru un turneu
  async details(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await accessor.getById(id);
    if (!turneu) return res.status(404).send('Turneu inexistent');
    
    const viewModel = new TurneuViewModel(turneu.Id, turneu.NumeTurneu, Number(turneu.TaxaStandardInscriere), turneu.Status || '');
    res.render('details', { turneu: viewModel });
  }

  // 3. CREATE (GET) - Afișează formularul gol
  createGet(req: Request, res: Response) {
    res.render('create');
  }

  // 4. CREATE (POST) - Salvează datele din formular și adaugă notificare
  async createPost(req: Request, res: Response) {
    const { NumeTurneu, TaxaStandardInscriere, Status, EstePublic } = req.body;
    await accessor.addEntity({
      NumeTurneu,
      TaxaStandardInscriere: parseFloat(TaxaStandardInscriere),
      Status,
      JocId: 1 // Hardcodat temporar pentru exemplul MVC
    });

    // Se adaugă automat o notificare când se creează un turneu nou
    await notificareAccessor.addNotificare(
      'Turneu Nou Adăugat',
      `Turneul "${NumeTurneu}" a fost programat cu succes (Taxă: ${TaxaStandardInscriere} RON, Status: ${Status || 'Programat'}).`
    );

    res.redirect('/turnee'); // Ne întoarcem la Index
  }

  // 5. EDIT (GET) - Afișează formularul completat cu datele existente
  async editGet(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await accessor.getById(id);
    res.render('edit', { turneu });
  }

  // 6. EDIT (POST) - Salvează modificările
  async editPost(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const { NumeTurneu, TaxaStandardInscriere, Status } = req.body;
    await accessor.updateEntity(id, {
      NumeTurneu,
      TaxaStandardInscriere: parseFloat(TaxaStandardInscriere),
      Status
    });
    res.redirect('/turnee');
  }

  // 7. DELETE (GET) - Exercitiul 2: Pagina de confirmare stergere logica
  async deleteGet(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await accessor.getById(id);
    if (!turneu) return res.status(404).send('Turneu inexistent');
    const viewModel = new TurneuViewModel(turneu.Id, turneu.NumeTurneu, Number(turneu.TaxaStandardInscriere), turneu.Status || '');
    res.render('turnee/delete', { turneu: viewModel });
  }

  // 8. DELETE (POST) - Exercitiul 2: SOFT DELETE - Seteaza IsDeleted = true (nu sterge fizic)
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    await accessor.softDelete(id);
    res.redirect('/turnee');
  }
}
