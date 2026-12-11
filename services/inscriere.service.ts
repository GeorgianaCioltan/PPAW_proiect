import { Inscriere } from '@prisma/client';
import { IInscriereService } from '../interfaces/inscriere.service.interface';
import { IInscriereAccessor } from '../interfaces/inscriere.accessor.interface';
import { ITurneuAccessor } from '../interfaces/turneu.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { getOrSetCache } from '../infrastructure/cache.helper';
import { NotFoundError } from '../infrastructure/errors';
import { parsePositiveInt } from '../infrastructure/validation';
import { InscriereIndexViewModel, InscriereCreateViewModel } from '../inscriere.model';
import { CreateInscriereDto } from '../inscriere.dto';

interface InscriereServiceDependencies {
  inscriereAccessor: IInscriereAccessor;
  turneuAccessor: ITurneuAccessor;
  cacheManager?: ICache;
}

export class InscriereService implements IInscriereService {
  private inscriereAccessor: IInscriereAccessor;
  private turneuAccessor: ITurneuAccessor;
  private cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('InscriereService');

  constructor(
    depsOrAccessor: InscriereServiceDependencies | IInscriereAccessor,
    turneuAccessor?: ITurneuAccessor,
    cacheManager?: ICache
  ) {
    this.inscriereAccessor =
      (depsOrAccessor as InscriereServiceDependencies)?.inscriereAccessor ??
      (depsOrAccessor as IInscriereAccessor);
    this.turneuAccessor =
      (depsOrAccessor as InscriereServiceDependencies)?.turneuAccessor ??
      turneuAccessor!;
    this.cacheManager =
      (depsOrAccessor as InscriereServiceDependencies)?.cacheManager ??
      cacheManager ??
      new MemoryCacheService();
  }

  async getAllForIndex(): Promise<InscriereIndexViewModel[]> {
    this.logger.debug('getAllForIndex apelat');
    try {
      return await getOrSetCache<InscriereIndexViewModel[]>(
        this.cacheManager,
        this.logger,
        'inscrieri_all',
        async () => {
          const inscrieri = await this.inscriereAccessor.getAll();
          return inscrieri.map(i => {
            const turneuNume = i.Turneu
              ? i.Turneu.IsDeleted
                ? `${i.Turneu.NumeTurneu} (Arhivat)`
                : i.Turneu.NumeTurneu
              : `Turneu #${i.TurneuId}`;

            return new InscriereIndexViewModel(
              i.Id,
              i.Utilizator?.Username || `Utilizator #${i.UtilizatorId}`,
              turneuNume,
              Number(i.TaxaFinala),
              i.StatusPlata || 'Neplatit'
            );
          });
        }
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting inscrieri from db');
      throw error;
    }
  }

  async getCreateViewModel(): Promise<InscriereCreateViewModel> {
    this.logger.debug('getCreateViewModel apelat');
    try {
      return await getOrSetCache<InscriereCreateViewModel>(
        this.cacheManager,
        this.logger,
        'inscrieri_create_options',
        async () => {
          const options = await this.inscriereAccessor.getCreateOptions();
          const mappedTurnee = options.turnee.map(t => ({
            Id: t.Id,
            NumeTurneu: t.NumeTurneu,
            Taxa: Number(t.TaxaStandardInscriere)
          }));
          return new InscriereCreateViewModel(options.utilizatori, mappedTurnee);
        }
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting inscriere create options from db');
      throw error;
    }
  }

  async createInscriere(data: CreateInscriereDto): Promise<Inscriere> {
    const parsedTurneuId = parsePositiveInt(data?.TurneuId, 'TurneuId');
    const parsedUtilizatorId = parsePositiveInt(data?.UtilizatorId, 'UtilizatorId');

    this.logger.info(
      `createInscriere apelat (TurneuId=${parsedTurneuId}, UtilizatorId=${parsedUtilizatorId})`
    );

    try {
      const turneu = await this.turneuAccessor.getById(parsedTurneuId);
      if (!turneu) {
        throw new NotFoundError('Turneul selectat nu există sau a fost șters.');
      }

      const utilizatorExistent = await this.inscriereAccessor.utilizatorExists(parsedUtilizatorId);
      if (!utilizatorExistent) {
        throw new NotFoundError('Utilizatorul selectat nu există.');
      }

      // Sursa de adevăr pentru taxă este baza de date, nu payload-ul trimis de client
      const officialFee = Number(turneu.TaxaStandardInscriere);

      const created = await this.inscriereAccessor.addEntity({
        TurneuId: parsedTurneuId,
        UtilizatorId: parsedUtilizatorId,
        TaxaStandard: officialFee,
        TaxaFinala: officialFee,
        StatusPlata: 'Neplatit'
      });

      this.cacheManager.removeByPattern('inscrieri_');
      this.logger.info(`Înscriere creată cu id=${created.Id} -> cache "inscrieri_*" invalidat`);
      return created;
    } catch (error) {
      this.logger.error(error, 'Error on creating inscriere in db');
      throw error;
    }
  }
}
