import { Request, Response } from 'express';
import { INotificareService } from './interfaces/notificare.service.interface';
import { LogManager } from './infrastructure/logger.service';
import { getValidatedId } from './infrastructure/http.middleware';

interface NotificareControllerDependencies {
  notificareService: INotificareService;
}

export class NotificareController {
  private notificareService: INotificareService;
  private readonly logger = LogManager.getCurrentClassLogger('NotificareController');

  constructor(depsOrService: NotificareControllerDependencies | INotificareService) {
    this.notificareService =
      (depsOrService as NotificareControllerDependencies)?.notificareService ??
      (depsOrService as INotificareService);
  }

  async index(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /notificari - listare notificări');
    const notificari = await this.notificareService.getAll();
    res.render('notificari/index', { notificari });
  }

  async deletePost(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`POST /notificari/delete/${id} (hard delete)`);
    await this.notificareService.hardDelete(id);
    res.redirect('/notificari');
  }
}
