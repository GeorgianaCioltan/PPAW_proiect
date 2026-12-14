import { Request, Response } from 'express';
import { IInscriereService } from './interfaces/inscriere.service.interface';
import { InscriereApiDto } from './inscriere.dto';
import { LogManager } from './infrastructure/logger.service';

interface InscriereApiControllerDependencies {
  inscriereService: IInscriereService;
}

export class InscriereApiController {
  private readonly inscriereService: IInscriereService;
  private readonly logger = LogManager.getCurrentClassLogger('InscriereApiController');

  constructor(depsOrService: InscriereApiControllerDependencies | IInscriereService) {
    this.inscriereService =
      (depsOrService as InscriereApiControllerDependencies)?.inscriereService ??
      (depsOrService as IInscriereService);
  }

  async getAll(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /api/inscrieri');
    const inscrieri = await this.inscriereService.getAllForIndex();
    res.status(200).json(inscrieri);
  }

  async create(req: Request, res: Response): Promise<void> {
    this.logger.info('POST /api/inscrieri');
    const created = await this.inscriereService.createInscriere(req.body);
    const dto = new InscriereApiDto(
      created.Id,
      created.TurneuId,
      created.UtilizatorId,
      created.TaxaFinala,
      created.StatusPlata ?? 'Neplatit'
    );
    res.status(201).json({
      mesaj: 'Înscriere creată cu succes; comanda de confirmare a fost trimisă asincron către coada RabbitMQ.',
      inscriere: dto
    });
  }
}
