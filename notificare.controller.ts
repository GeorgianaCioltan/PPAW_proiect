import { Request, Response } from 'express';
import { NotificareAccessor } from './notificare.accessor';

const accessor = new NotificareAccessor();

export class NotificareController {

    // 1. INDEX - Afișează panoul de notificări
    async index(req: Request, res: Response) {
        const notificari = await accessor.getAll();
        res.render('notificari/index', { notificari });
    }

    // 2. HARD DELETE (POST) - Șterge fizic notificarea din baza de date
    async deletePost(req: Request, res: Response) {
        const id = parseInt(req.params.id as string);
        await accessor.hardDelete(id);
        res.redirect('/notificari');
    }
}
