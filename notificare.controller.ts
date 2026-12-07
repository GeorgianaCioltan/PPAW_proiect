import { Request, Response } from 'express';
import { INotificareAccessor } from './interfaces/notificare.accessor.interface';
import { LogManager } from './infrastructure/logger.service';

interface NotificareControllerDependencies {
  notificareAccessor: INotificareAccessor;
}

export class NotificareController {
  private notificareAccessor: INotificareAccessor;
  private readonly logger = LogManager.getCurrentClassLogger('NotificareController');

  constructor(depsOrAccessor: NotificareControllerDependencies | INotificareAccessor) {
    this.notificareAccessor = (depsOrAccessor as any)?.notificareAccessor ?? (depsOrAccessor as INotificareAccessor);

    this.index = this.index.bind(this);
    this.deletePost = this.deletePost.bind(this);
  }

  // 1. INDEX - Afișează panoul de notificări
  async index(req: Request, res: Response) {
    try {
      this.logger.info('GET /notificari - listare notificări');
      const notificari = await this.notificareAccessor.getAll();
      res.render('notificari/index', { notificari });
    } catch (error) {
      this.logger.error(error, 'Error on getting notificari from db');
      res.status(500).send('Eroare la încărcarea notificărilor');
    }
  }

  // 2. HARD DELETE (POST) - Șterge fizic notificarea din baza de date
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`POST /notificari/delete/${id} (hard delete)`);
      await this.notificareAccessor.hardDelete(id);
      res.redirect('/notificari');
    } catch (error) {
      this.logger.error(error, `Error on hard deleting notificare id=${id}`);
      res.status(500).send('Eroare la ștergerea notificării');
    }
  }
}
