import { Request, Response } from 'express';
import { InscriereAccessor } from './inscriere.accesor';
import { InscriereIndexViewModel, InscriereCreateViewModel } from './inscriere.model';

const accessor = new InscriereAccessor();

export class InscriereController {
    
    // 1. INDEX - Administrare Subscripții
    async index(req: Request, res: Response) {
        const inscrieri = await accessor.getAll();
        
        // Mapăm datele din DB în modelul nostru complex care are câmpuri din 3 tabele
        const viewModels = inscrieri.map(i => new InscriereIndexViewModel(
            i.Id,
            i.Utilizator.Username, // Luăm Numele, nu ID-ul
            i.Turneu.NumeTurneu,   // Luăm Titlul turneului, nu ID-ul
            Number(i.TaxaFinala),
            i.StatusPlata || 'Neplatit'
        ));

        res.render('inscrieri/index', { inscrieri: viewModels });
    }

    // 2. CREATE (GET) - Afișează formularul complex
    async createGet(req: Request, res: Response) {
        const options = await accessor.getCreateOptions();
        
        // Creăm modelul special de Create cerut de profesoară
        const createViewModel = new InscriereCreateViewModel(options.utilizatori, options.turnee);
        
        res.render('inscrieri/create', { model: createViewModel });
    }

    // 3. CREATE (POST) - Salvează datele din formular
    async createPost(req: Request, res: Response) {
        const { TurneuId, UtilizatorId, TaxaStandard } = req.body;
        
        await accessor.addEntity({
            TurneuId: parseInt(TurneuId),
            UtilizatorId: parseInt(UtilizatorId),
            TaxaStandard: parseFloat(TaxaStandard),
            TaxaFinala: parseFloat(TaxaStandard), // Fără discount momentan
            StatusPlata: 'Neplatit'
        });

        res.redirect('/inscrieri');
    }
}