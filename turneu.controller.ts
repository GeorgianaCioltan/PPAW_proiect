import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';

interface TurneuControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuController {
  private turneuService: ITurneuService;

  constructor(depsOrService: TurneuControllerDependencies | ITurneuService) {
    this.turneuService = (depsOrService as any)?.turneuService ?? (depsOrService as ITurneuService);

    // Binding metode pentru păstrarea contextului 'this'
    this.index = this.index.bind(this);
    this.details = this.details.bind(this);
    this.createGet = this.createGet.bind(this);
    this.createPost = this.createPost.bind(this);
    this.editGet = this.editGet.bind(this);
    this.editPost = this.editPost.bind(this);
    this.deleteGet = this.deleteGet.bind(this);
    this.deletePost = this.deletePost.bind(this);
  }

  // 1. INDEX - Afișează toate turneele (exclude cele cu IsDeleted = true)
  async index(req: Request, res: Response) {
    const turnee = await this.turneuService.getAllViewModels();
    res.render('index', { turnee });
  }

  // 2. DETAILS - Afișează detalii pentru un turneu
  async details(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await this.turneuService.getViewModelById(id);
    if (!turneu) return res.status(404).send('Turneu inexistent');
    res.render('details', { turneu });
  }

  // 3. CREATE (GET) - Afișează formularul gol
  createGet(req: Request, res: Response) {
    res.render('create');
  }

  // 4. CREATE (POST) - Salvează datele din formular și adaugă notificare prin Service
  async createPost(req: Request, res: Response) {
    await this.turneuService.createFromMvc(req.body);
    res.redirect('/turnee');
  }

  // 5. EDIT (GET) - Afișează formularul completat cu datele existente
  async editGet(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await this.turneuService.getRawById(id);
    if (!turneu) return res.status(404).send('Turneu inexistent');
    res.render('edit', { turneu });
  }

  // 6. EDIT (POST) - Salvează modificările prin Service
  async editPost(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    await this.turneuService.updateFromMvc(id, req.body);
    res.redirect('/turnee');
  }

  // 7. DELETE (GET) - Pagina de confirmare ștergere logică
  async deleteGet(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const turneu = await this.turneuService.getViewModelById(id);
    if (!turneu) return res.status(404).send('Turneu inexistent');
    res.render('turnee/delete', { turneu });
  }

  // 8. DELETE (POST) - SOFT DELETE: Marchează IsDeleted = true prin Service
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    try {
      await this.turneuService.softDelete(id);
      res.redirect('/turnee');
    } catch (error) {
      res.status(404).send('Turneu inexistent sau deja șters');
    }
  }
}
