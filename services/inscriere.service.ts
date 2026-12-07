import { IInscriereService } from '../interfaces/inscriere.service.interface';
import { IInscriereAccessor } from '../interfaces/inscriere.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { InscriereIndexViewModel, InscriereCreateViewModel } from '../inscriere.model';
import { CreateInscriereDto } from '../inscriere.dto';

interface InscriereServiceDependencies {
  inscriereAccessor: IInscriereAccessor;
  cacheManager?: ICache;
}

export class InscriereService implements IInscriereService {
  private inscriereAccessor: IInscriereAccessor;
  private cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('InscriereService');

  constructor(
    depsOrAccessor: InscriereServiceDependencies | IInscriereAccessor,
    cacheManager?: ICache
  ) {
    this.inscriereAccessor = (depsOrAccessor as any)?.inscriereAccessor ?? (depsOrAccessor as IInscriereAccessor);
    this.cacheManager = (depsOrAccessor as any)?.cacheManager ?? cacheManager ?? new MemoryCacheService();
  }

  private async getOrSetCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    if (this.cacheManager.isSet(key)) {
      const cached = this.cacheManager.get<T>(key);
      if (cached !== null) {
        this.logger.info(`CACHE HIT -> key="${key}"`);
        return cached;
      }
    }

    this.logger.info(`CACHE MISS -> key="${key}", preluare din baza de date`);
    const result = await fetcher();
    if (result !== null && result !== undefined) {
      this.cacheManager.set(key, result);
    }
    return result;
  }

  // 1. INDEX - Returnează datele mapate în InscriereIndexViewModel
  async getAllForIndex(): Promise<InscriereIndexViewModel[]> {
    this.logger.debug('getAllForIndex apelat');
    try {
      return await this.getOrSetCache<InscriereIndexViewModel[]>('inscrieri_all', async () => {
        const inscrieri = await this.inscriereAccessor.getAll();
        return inscrieri.map(i => new InscriereIndexViewModel(
          i.Id,
          i.Utilizator?.Username || `Utilizator #${i.UtilizatorId}`,
          i.Turneu?.NumeTurneu || `Turneu #${i.TurneuId}`,
          Number(i.TaxaFinala),
          i.StatusPlata || 'Neplatit'
        ));
      });
    } catch (error) {
      this.logger.error(error, 'Error on getting inscrieri from db');
      throw error;
    }
  }

  // 2. CREATE (GET) - Pregătește datele pentru dropdown-urile formularului
  async getCreateViewModel(): Promise<InscriereCreateViewModel> {
    this.logger.debug('getCreateViewModel apelat');
    try {
      return await this.getOrSetCache<InscriereCreateViewModel>('inscrieri_create_options', async () => {
        const options = await this.inscriereAccessor.getCreateOptions();
        return new InscriereCreateViewModel(options.utilizatori, options.turnee);
      });
    } catch (error) {
      this.logger.error(error, 'Error on getting inscriere create options from db');
      throw error;
    }
  }

  // 3. CREATE (POST) - Validare/parsare input DTO și salvare + resetare cache
  async createInscriere(data: CreateInscriereDto): Promise<any> {
    this.logger.info(
      `createInscriere apelat (TurneuId=${data.TurneuId}, UtilizatorId=${data.UtilizatorId})`
    );
    try {
      const parsedTurneuId = parseInt(data.TurneuId as string);
      const parsedUtilizatorId = parseInt(data.UtilizatorId as string);
      const parsedTaxa = parseFloat(data.TaxaStandard as string) || 0;

      const created = await this.inscriereAccessor.addEntity({
        TurneuId: parsedTurneuId,
        UtilizatorId: parsedUtilizatorId,
        TaxaStandard: parsedTaxa,
        TaxaFinala: parsedTaxa, // Fără discount momentan
        StatusPlata: 'Neplatit'
      });

      this.cacheManager.removeByPattern('inscrieri_');
      this.logger.info(`Înscriere creată cu id=${created?.Id} -> cache "inscrieri_*" invalidat`);
      return created;
    } catch (error) {
      this.logger.error(error, 'Error on creating inscriere in db');
      throw error;
    }
  }
}
