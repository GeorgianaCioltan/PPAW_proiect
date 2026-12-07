import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';
import { LogManager } from './infrastructure/logger.service';

interface TurneuApiControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuApiController {
  private turneuService: ITurneuService;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuApiController');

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
    try {
      this.logger.info('GET /api/turnee');
      const mappedData = await this.turneuService.getAllApiDtos();
      res.status(200).json(mappedData);
    } catch (error) {
      this.logger.error(error, 'Error on GET /api/turnee');
      res.status(500).json({ mesaj: 'Eroare internă la preluarea turneelor' });
    }
  }

  // GET by ID (Afișează detaliile despre o entitate - returnat ca DTO)
  async getById(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`GET /api/turnee/${id}`);
      const mappedData = await this.turneuService.getApiDtoById(id);

      if (!mappedData) {
        this.logger.warn(`GET /api/turnee/${id} -> Turneul nu a fost găsit`);
        return res.status(404).json({ mesaj: 'Turneul nu a fost găsit' });
      }

      res.status(200).json(mappedData);
    } catch (error) {
      this.logger.error(error, `Error on GET /api/turnee/${id}`);
      res.status(500).json({ mesaj: 'Eroare internă la preluarea turneului' });
    }
  }

  // POST (Adaugă o entitate prin DTO)
  async create(req: Request, res: Response) {
    try {
      this.logger.info(`POST /api/turnee -> NumeTurneu="${req.body?.NumeTurneu}"`);
      const turneuNou = await this.turneuService.createFromApi(req.body);
      res.status(201).json({ mesaj: 'Turneu creat cu succes', turneu: turneuNou });
    } catch (error) {
      this.logger.error(error, 'Error on POST /api/turnee');
      res.status(400).json({ mesaj: 'Eroare la crearea turneului' });
    }
  }

  // PUT (Actualizează o entitate prin DTO)
  async update(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`PUT /api/turnee/${id}`);
      const turneuActualizat = await this.turneuService.updateFromApi(id, req.body);
      res.status(200).json({ mesaj: 'Turneu actualizat', turneu: turneuActualizat });
    } catch (error) {
      this.logger.error(error, `Error on PUT /api/turnee/${id}`);
      res.status(400).json({ mesaj: 'Eroare la actualizare. Posibil ID invalid.' });
    }
  }

  // DELETE - SOFT DELETE: Marchează turneul ca șters (IsDeleted = true)
  async softDelete(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`DELETE /api/turnee/${id}`);
      await this.turneuService.softDelete(id);
      res.status(200).json({ mesaj: `Turneul cu id=${id} a fost șters logic (soft delete). IsDeleted = true.` });
    } catch (error: any) {
      this.logger.error(error, `Error on DELETE /api/turnee/${id}`);
      res.status(404).json({ mesaj: error?.message || 'Turneul nu a fost găsit sau este deja șters' });
    }
  }
}
