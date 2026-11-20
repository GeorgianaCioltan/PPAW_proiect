import { Request, Response } from 'express';
import { TurneuAccessor } from './turneu.accessor';
import { TurneuApiDto } from './turneu.dto';
import { NotificareAccessor } from './notificare.accessor';

const accessor = new TurneuAccessor();
const notificareAccessor = new NotificareAccessor();

export class TurneuApiController {
    
    // GET (Afișează toate entitățile - Exercitiul 2: exclude turneele sterse logic)
    async getAll(req: Request, res: Response) {
        const turnee = await accessor.getAll();
        
        const mappedData = turnee.map(t => new TurneuApiDto(t.Id, t.NumeTurneu, t.TaxaStandardInscriere, t.Status!));
        
        res.status(200).json(mappedData);
    }

    // GET by ID (Afișează detaliile despre o entitate - Exercitiul 2: returneaza 404 daca e sters logic)
    async getById(req: Request, res: Response) {
        const id = parseInt(req.params.id);
        const turneu = await accessor.getById(id);
        
        if (!turneu) {
            return res.status(404).json({ mesaj: "Turneul nu a fost găsit" });
        }
        
        const mappedData = new TurneuApiDto(turneu.Id, turneu.NumeTurneu, turneu.TaxaStandardInscriere, turneu.Status!);
        res.status(200).json(mappedData);
    }

    // POST (Adaugă o entitate) - Datele vin în Body-ul request-ului
    async create(req: Request, res: Response) {
        const { NumeTurneu, TaxaStandardInscriere, Status, JocId } = req.body;
        
        const turneuNou = await accessor.addEntity({
            NumeTurneu,
            TaxaStandardInscriere: parseFloat(TaxaStandardInscriere),
            Status,
            JocId: JocId || 1 // Fallback la 1 dacă nu e trimis
        });
        
        // Adăugare automată notificare în sistem
        await notificareAccessor.addNotificare(
            'Turneu Nou Adăugat (API)',
            `Turneul "${NumeTurneu}" a fost creat prin API (Taxă: ${TaxaStandardInscriere} RON).`
        );

        res.status(201).json({ mesaj: "Turneu creat cu succes", turneu: turneuNou });
    }

    // PUT (Actualizează o entitate) - Datele vin în Body-ul request-ului
    async update(req: Request, res: Response) {
        const id = parseInt(req.params.id);
        const { NumeTurneu, TaxaStandardInscriere, Status } = req.body;
        
        try {
            const turneuActualizat = await accessor.updateEntity(id, {
                NumeTurneu,
                TaxaStandardInscriere: parseFloat(TaxaStandardInscriere),
                Status
            });
            res.status(200).json({ mesaj: "Turneu actualizat", turneu: turneuActualizat });
        } catch (error) {
            res.status(400).json({ mesaj: "Eroare la actualizare. Posibil ID invalid." });
        }
    }

    // DELETE - Exercitiul 2: SOFT DELETE - Marcheaza turneul ca sters (IsDeleted = true)
    async softDelete(req: Request, res: Response) {
        const id = parseInt(req.params.id);
        
        const turneuExistent = await accessor.getById(id);
        if (!turneuExistent) {
            return res.status(404).json({ mesaj: "Turneul nu a fost găsit sau este deja șters" });
        }

        try {
            await accessor.softDelete(id);
            res.status(200).json({ mesaj: `Turneul cu id=${id} a fost șters logic (soft delete). IsDeleted = true.` });
        } catch (error) {
            res.status(400).json({ mesaj: "Eroare la stergere. Posibil ID invalid." });
        }
    }
}
