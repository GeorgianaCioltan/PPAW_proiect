import { Request, Response } from 'express';
import { INotificareAccessor } from './interfaces/notificare.accessor.interface';

interface NotificareControllerDependencies {
  notificareAccessor: INotificareAccessor;
}

export class NotificareController {
  private notificareAccessor: INotificareAccessor;

  constructor(depsOrAccessor: NotificareControllerDependencies | INotificareAccessor) {
    this.notificareAccessor = (depsOrAccessor as any)?.notificareAccessor ?? (depsOrAccessor as INotificareAccessor);

    this.index = this.index.bind(this);
    this.deletePost = this.deletePost.bind(this);
  }

  // 1. INDEX - Afișează panoul de notificări
  async index(req: Request, res: Response) {
    const notificari = await this.notificareAccessor.getAll();
    res.render('notificari/index', { notificari });
  }

  // 2. HARD DELETE (POST) - Șterge fizic notificarea din baza de date
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    await this.notificareAccessor.hardDelete(id);
    res.redirect('/notificari');
  }
}
