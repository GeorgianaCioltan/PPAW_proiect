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
    this.inscriereService =
      (depsOrService as InscriereControllerDependencies)?.inscriereService ??
      (depsOrService as IInscriereService);
  }

  async index(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /inscrieri - listare înscrieri');
    const inscrieri = await this.inscriereService.getAllForIndex();
    res.render('inscrieri/index', { inscrieri });
  }

  async createGet(_req: Request, res: Response): Promise<void> {
    this.logger.debug('GET /inscrieri/create');
    const createViewModel = await this.inscriereService.getCreateViewModel();
    res.render('inscrieri/create', { model: createViewModel });
  }

  async createPost(req: Request, res: Response): Promise<void> {
    this.logger.info('POST /inscrieri/create');
    await this.inscriereService.createInscriere(req.body);
    res.redirect('/inscrieri');
  }
}
