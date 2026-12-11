import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';
import { LogManager } from './infrastructure/logger.service';
import { NotFoundError } from './infrastructure/errors';
import { getValidatedId } from './infrastructure/http.middleware';

interface TurneuApiControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuApiController {
  private turneuService: ITurneuService;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuApiController');

  constructor(depsOrService: TurneuApiControllerDependencies | ITurneuService) {
    this.turneuService =
      (depsOrService as TurneuApiControllerDependencies)?.turneuService ??
      (depsOrService as ITurneuService);
  }

  async getAll(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /api/turnee');
    const mappedData = await this.turneuService.getAllApiDtos();
    res.status(200).json(mappedData);
  }

  async getById(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`GET /api/turnee/${id}`);
    const mappedData = await this.turneuService.getApiDtoById(id);
    if (!mappedData) {
      throw new NotFoundError('Turneul nu a fost găsit');
    }
    res.status(200).json(mappedData);
  }

  async create(req: Request, res: Response): Promise<void> {
    this.logger.info('POST /api/turnee');
    const turneuNou = await this.turneuService.createFromApi(req.body);
    res.status(201).json({ mesaj: 'Turneu creat cu succes', turneu: turneuNou });
  }

  async update(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`PUT /api/turnee/${id}`);
    const turneuActualizat = await this.turneuService.updateFromApi(id, req.body);
    res.status(200).json({ mesaj: 'Turneu actualizat', turneu: turneuActualizat });
  }

  async softDelete(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`DELETE /api/turnee/${id}`);
    await this.turneuService.softDelete(id);
    res.status(200).json({
      mesaj: `Turneul cu id=${id} a fost șters logic (soft delete). IsDeleted = true.`
    });
  }
}
