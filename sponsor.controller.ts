import { Request, Response } from 'express';
import { SponsorAccessor } from './sponsor.accessor';

const accessor = new SponsorAccessor();

export class SponsorController {

    // 1. INDEX - Afișează sponsorii activi (IsDeleted = false)
    async index(req: Request, res: Response) {
        const sponsori = await accessor.getAll();
        res.render('sponsori/index', { sponsori });
    }

    // 2. CREATE (GET) - Afișează formularul gol
    createGet(req: Request, res: Response) {
        res.render('sponsori/create');
    }

    // 3. CREATE (POST) - Salvează datele din formular
    async createPost(req: Request, res: Response) {
        const { NumeSponsor, SumaOferita } = req.body;
        await accessor.addEntity({
            NumeSponsor,
            SumaOferita: SumaOferita ? parseFloat(SumaOferita) : null
        });
        res.redirect('/sponsori');
    }

    // 4. DELETE (GET) - Pagină de confirmare soft delete
    async deleteGet(req: Request, res: Response) {
        const id = parseInt(req.params.id as string);
        const sponsor = await accessor.getById(id);
        if (!sponsor) return res.status(404).send('Sponsor inexistent');
        res.render('sponsori/delete', { sponsor });
    }

    // 5. DELETE (POST) - SOFT DELETE: setează IsDeleted = true, păstrând istoricul financiar
    async deletePost(req: Request, res: Response) {
        const id = parseInt(req.params.id as string);
        await accessor.softDelete(id);
        res.redirect('/sponsori');
    }
}
