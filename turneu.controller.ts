import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';
import { LogManager } from './infrastructure/logger.service';
import { NotFoundError } from './infrastructure/errors';
import { getValidatedId } from './infrastructure/http.middleware';

interface TurneuControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuController {
  private turneuService: ITurneuService;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuController');

  constructor(depsOrService: TurneuControllerDependencies | ITurneuService) {
    this.turneuService =
      (depsOrService as TurneuControllerDependencies)?.turneuService ??
      (depsOrService as ITurneuService);
  }

  async index(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /turnee - listare turnee');
    const turnee = await this.turneuService.getAllViewModels();
    res.render('index', { turnee });
  }

  async details(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`GET /turnee/details/${id}`);
    const turneu = await this.turneuService.getViewModelById(id);
    if (!turneu) {
      throw new NotFoundError('Turneu inexistent');
    }
    res.render('details', { turneu });
  }

  createGet(_req: Request, res: Response): void {
    this.logger.debug('GET /turnee/create');
    res.render('create');
  }

  async createPost(req: Request, res: Response): Promise<void> {
    this.logger.info('POST /turnee/create');
    await this.turneuService.createFromMvc(req.body);
    res.redirect('/turnee');
  }

  async editGet(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.debug(`GET /turnee/edit/${id}`);
    const turneu = await this.turneuService.getRawById(id);
    if (!turneu) {
      throw new NotFoundError('Turneu inexistent');
    }
    res.render('edit', { turneu });
  }

  async editPost(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`POST /turnee/edit/${id}`);
    await this.turneuService.updateFromMvc(id, req.body);
    res.redirect('/turnee');
  }

  async deleteGet(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.debug(`GET /turnee/delete/${id}`);
    const turneu = await this.turneuService.getViewModelById(id);
    if (!turneu) {
      throw new NotFoundError('Turneu inexistent');
    }
    res.render('turnee/delete', { turneu });
  }

  async deletePost(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`POST /turnee/delete/${id} (soft delete)`);
    await this.turneuService.softDelete(id);
    res.redirect('/turnee');
  }
}
