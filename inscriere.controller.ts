import { Request, Response } from 'express';
import { IInscriereService } from './interfaces/inscriere.service.interface';

interface InscriereControllerDependencies {
  inscriereService: IInscriereService;
}

export class InscriereController {
  private inscriereService: IInscriereService;

  constructor(depsOrService: InscriereControllerDependencies | IInscriereService) {
    this.inscriereService = (depsOrService as any)?.inscriereService ?? (depsOrService as IInscriereService);

    this.index = this.index.bind(this);
    this.createGet = this.createGet.bind(this);
    this.createPost = this.createPost.bind(this);
  }

  // 1. INDEX - Administrare Subscripții (ViewModele preparate de Service)
  async index(req: Request, res: Response) {
    const inscrieri = await this.inscriereService.getAllForIndex();
    res.render('inscrieri/index', { inscrieri });
  }

  // 2. CREATE (GET) - Afișează formularul complex cu datele pregătite de Service
  async createGet(req: Request, res: Response) {
    const createViewModel = await this.inscriereService.getCreateViewModel();
    res.render('inscrieri/create', { model: createViewModel });
  }

  // 3. CREATE (POST) - Delegă salvarea către Service
  async createPost(req: Request, res: Response) {
    await this.inscriereService.createInscriere(req.body);
    res.redirect('/inscrieri');
  }
}
