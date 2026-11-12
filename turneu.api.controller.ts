import { Request, Response } from 'express';
import { TurneuAccessor } from './turneu.accessor';
import { TurneuApiDto } from './turneu.dto';

const accessor = new TurneuAccessor();

export class TurneuApiController {
    
    // GET (Afișează toate entitățile)
    async getAll(req: Request, res: Response) {
        const turnee = await accessor.getAll();
        
        // Exercițiul 2: Funcția .map() acționează ca mapper-ul automat în Node.js, 
        // transformând modelul bazei de date în noul TurneuApiDto.
        const mappedData = turnee.map(t => new TurneuApiDto(t.Id, t.NumeTurneu, t.TaxaStandardInscriere, t.Status!));
        
        res.status(200).json(mappedData);
    }

    // GET by ID (Afișează detaliile despre o entitate)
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
}