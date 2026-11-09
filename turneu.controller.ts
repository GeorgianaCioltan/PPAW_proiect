import { Request, Response } from 'express';
import { TurneuAccessor } from './turneu.accessor';
import { TurneuViewModel } from './turneu.model';

const accessor = new TurneuAccessor();

export class TurneuController {
  
  // 1. INDEX - Afișează toate turneele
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

  // 4. CREATE (POST) - Salvează datele din formular
  async createPost(req: Request, res: Response) {
    const { NumeTurneu, TaxaStandardInscriere, Status, EstePublic } = req.body;
    await accessor.addEntity({
      NumeTurneu,
      TaxaStandardInscriere: parseFloat(TaxaStandardInscriere),
      Status,
      JocId: 1 // Hardcodat temporar pentru exemplul MVC
    });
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
}