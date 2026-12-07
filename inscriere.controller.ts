import { Request, Response } from 'express';
import { IInscriereService } from './interfaces/inscriere.service.interface';
import { LogManager } from './infrastructure/logger.service';

interface InscriereControllerDependencies {
  inscriereService: IInscriereService;
}

export class InscriereController {
  private inscriereService: IInscriereService;
  private readonly logger = LogManager.getCurrentClassLogger('InscriereController');

  constructor(depsOrService: InscriereControllerDependencies | IInscriereService) {
    this.inscriereService = (depsOrService as any)?.inscriereService ?? (depsOrService as IInscriereService);

    this.index = this.index.bind(this);
    this.createGet = this.createGet.bind(this);
    this.createPost = this.createPost.bind(this);
  }

  // 1. INDEX - Administrare Subscripții (ViewModele preparate de Service)
  async index(req: Request, res: Response) {
    try {
      this.logger.info('GET /inscrieri - listare înscrieri');
      const inscrieri = await this.inscriereService.getAllForIndex();
      res.render('inscrieri/index', { inscrieri });
    } catch (error) {
      this.logger.error(error, 'Error on GET /inscrieri');
      res.status(500).send('Eroare la încărcarea înscrierilor');
    }
  }

  // 2. CREATE (GET) - Afișează formularul complex cu datele pregătite de Service
  async createGet(req: Request, res: Response) {
    try {
      this.logger.debug('GET /inscrieri/create');
      const createViewModel = await this.inscriereService.getCreateViewModel();
      res.render('inscrieri/create', { model: createViewModel });
    } catch (error) {
      this.logger.error(error, 'Error on GET /inscrieri/create');
      res.status(500).send('Eroare la încărcarea formularului de înscriere');
    }
  }

  // 3. CREATE (POST) - Delegă salvarea către Service
  async createPost(req: Request, res: Response) {
    try {
      this.logger.info(`POST /inscrieri/create -> TurneuId=${req.body?.TurneuId}, UtilizatorId=${req.body?.UtilizatorId}`);
      await this.inscriereService.createInscriere(req.body);
      res.redirect('/inscrieri');
    } catch (error) {
      this.logger.error(error, 'Error on POST /inscrieri/create');
      res.status(500).send('Eroare la salvarea înscrierii');
    }
  }
}
