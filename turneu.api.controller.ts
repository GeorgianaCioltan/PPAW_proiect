import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';

interface TurneuApiControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuApiController {
  private turneuService: ITurneuService;

  constructor(depsOrService: TurneuApiControllerDependencies | ITurneuService) {
    this.turneuService = (depsOrService as any)?.turneuService ?? (depsOrService as ITurneuService);

    this.getAll = this.getAll.bind(this);
    this.getById = this.getById.bind(this);
    this.create = this.create.bind(this);
    this.update = this.update.bind(this);
    this.softDelete = this.softDelete.bind(this);
  }

  // GET (Afișează toate entitățile - transformate în DTO securizat în Service)
  async getAll(req: Request, res: Response) {
    const mappedData = await this.turneuService.getAllApiDtos();
    res.status(200).json(mappedData);
  }

  // GET by ID (Afișează detaliile despre o entitate - returnat ca DTO)
  async getById(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    const mappedData = await this.turneuService.getApiDtoById(id);

    if (!mappedData) {
      return res.status(404).json({ mesaj: "Turneul nu a fost găsit" });
    }

    res.status(200).json(mappedData);
  }

  // POST (Adaugă o entitate prin DTO)
  async create(req: Request, res: Response) {
    const turneuNou = await this.turneuService.createFromApi(req.body);
    res.status(201).json({ mesaj: "Turneu creat cu succes", turneu: turneuNou });
  }

  // PUT (Actualizează o entitate prin DTO)
  async update(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    try {
      const turneuActualizat = await this.turneuService.updateFromApi(id, req.body);
      res.status(200).json({ mesaj: "Turneu actualizat", turneu: turneuActualizat });
    } catch (error) {
      res.status(400).json({ mesaj: "Eroare la actualizare. Posibil ID invalid." });
    }
  }

  // DELETE - SOFT DELETE: Marchează turneul ca șters (IsDeleted = true)
  async softDelete(req: Request, res: Response) {
    const id = parseInt(req.params.id);
    try {
      await this.turneuService.softDelete(id);
      res.status(200).json({ mesaj: `Turneul cu id=${id} a fost șters logic (soft delete). IsDeleted = true.` });
    } catch (error: any) {
      res.status(404).json({ mesaj: error?.message || "Turneul nu a fost găsit sau este deja șters" });
    }
  }
}
