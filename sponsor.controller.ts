import { Request, Response } from 'express';
import { SponsorAccessor } from './sponsor.accessor';

const accessor = new SponsorAccessor();

export class SponsorController {

    // 1. INDEX - Afiseaza toti sponsorii
    async index(req: Request, res: Response) {
        const sponsori = await accessor.getAll();
        res.render('sponsori/index', { sponsori });
    }

    // 2. CREATE (GET) - Afiseaza formularul gol
    createGet(req: Request, res: Response) {
        res.render('sponsori/create');
    }

    // 3. CREATE (POST) - Salveaza datele din formular
    async createPost(req: Request, res: Response) {
        const { NumeSponsor, SumaOferita } = req.body;
        await accessor.addEntity({
            NumeSponsor,
            SumaOferita: SumaOferita ? parseFloat(SumaOferita) : null
        });
        res.redirect('/sponsori');
    }

    // 4. DELETE (GET) - Afiseaza pagina de confirmare stergere
    async deleteGet(req: Request, res: Response) {
        const id = parseInt(req.params.id);
        const sponsor = await accessor.getById(id);
        if (!sponsor) return res.status(404).send('Sponsor inexistent');
        res.render('sponsori/delete', { sponsor });
    }

    // 5. DELETE (POST) - Exercitiul 1: HARD DELETE - Sterge fizic din baza de date
    async deletePost(req: Request, res: Response) {
        const id = parseInt(req.params.id);
        await accessor.hardDelete(id);
        res.redirect('/sponsori');
    }
}
