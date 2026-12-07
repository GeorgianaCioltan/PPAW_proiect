import { ITurneuService } from '../interfaces/turneu.service.interface';
import { ITurneuAccessor } from '../interfaces/turneu.accessor.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { TurneuViewModel } from '../turneu.model';
import { TurneuApiDto, CreateTurneuDto, UpdateTurneuDto } from '../turneu.dto';

interface TurneuServiceDependencies {
  turneuAccessor: ITurneuAccessor;
  notificareAccessor: INotificareAccessor;
  cacheManager?: ICache;
}

export class TurneuService implements ITurneuService {
  private turneuAccessor: ITurneuAccessor;
  private notificareAccessor: INotificareAccessor;
  private cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuService');
  public readonly instanceId: string;

  constructor(
    depsOrAccessor: TurneuServiceDependencies | ITurneuAccessor,
    notificareAccessor?: INotificareAccessor,
    cacheManager?: ICache
  ) {
    this.turneuAccessor = (depsOrAccessor as any)?.turneuAccessor ?? (depsOrAccessor as ITurneuAccessor);
    this.notificareAccessor = (depsOrAccessor as any)?.notificareAccessor ?? notificareAccessor!;
    this.cacheManager = (depsOrAccessor as any)?.cacheManager ?? cacheManager ?? new MemoryCacheService();

    this.instanceId = Math.random().toString(36).substring(7);
    this.logger.debug(`INSTANȚIERE NOUĂ -> instanceId: "${this.instanceId}"`);
  }

  /**
   * Helper intern pentru citirea din cache sau DB (Etapa 2 - Lab 11).
   */
  private async getOrSetCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    if (this.cacheManager.isSet(key)) {
      const cached = this.cacheManager.get<T>(key);
      if (cached !== null) {
        this.logger.info(`[${this.instanceId}] CACHE HIT -> key="${key}"`);
        return cached;
      }
    }

    this.logger.info(`[${this.instanceId}] CACHE MISS -> key="${key}", preluare din baza de date`);
    const result = await fetcher();
    if (result !== null && result !== undefined) {
      this.cacheManager.set(key, result);
    }
    return result;
  }

  /**
   * Resetează cheile de cache afectate de modificări (Add, Update, Delete).
   */
  private invalidateTurneuCache(id?: number): void {
    this.cacheManager.removeByPattern('turnee_');
    this.cacheManager.removeByPattern('inscrieri_');
    if (id !== undefined) {
      this.cacheManager.remove(`turneu_viewmodel_${id}`);
      this.cacheManager.remove(`turneu_raw_${id}`);
      this.cacheManager.remove(`turneu_apidto_${id}`);
    }
    this.logger.info(
      `[${this.instanceId}] Cache invalidat pentru turnee${id !== undefined ? ` (id=${id})` : ''} și înscrieri`
    );
  }

  // ==========================================
  // METODE PENTRU MVC CONTROLLER (Presentation Layer)
  // ==========================================

  async getAllViewModels(): Promise<TurneuViewModel[]> {
    this.logger.debug(`[${this.instanceId}] getAllViewModels apelat`);
    try {
      return await this.getOrSetCache<TurneuViewModel[]>('turnee_viewmodels_all', async () => {
        const turnee = await this.turneuAccessor.getAll();
        return turnee.map(t => new TurneuViewModel(
          t.Id,
          t.NumeTurneu,
          Number(t.TaxaStandardInscriere),
          t.Status || ''
        ));
      });
    } catch (error) {
      this.logger.error(error, 'Error on getting turnee viewmodels from db');
      throw error;
    }
  }

  async getViewModelById(id: number): Promise<TurneuViewModel | null> {
    this.logger.debug(`[${this.instanceId}] getViewModelById(${id}) apelat`);
    try {
      return await this.getOrSetCache<TurneuViewModel | null>(`turneu_viewmodel_${id}`, async () => {
        const turneu = await this.turneuAccessor.getById(id);
        if (!turneu) return null;
        return new TurneuViewModel(
          turneu.Id,
          turneu.NumeTurneu,
          Number(turneu.TaxaStandardInscriere),
          turneu.Status || ''
        );
      });
    } catch (error) {
      this.logger.error(error, `Error on getting turneu viewmodel id=${id} from db`);
      throw error;
    }
  }

  async getRawById(id: number): Promise<any | null> {
    this.logger.debug(`[${this.instanceId}] getRawById(${id}) apelat`);
    try {
      return await this.getOrSetCache<any | null>(`turneu_raw_${id}`, async () => {
        return await this.turneuAccessor.getById(id);
      });
    } catch (error) {
      this.logger.error(error, `Error on getting raw turneu id=${id} from db`);
      throw error;
    }
  }

  async createFromMvc(data: CreateTurneuDto): Promise<any> {
    this.logger.info(`[${this.instanceId}] createFromMvc apelat pentru "${data.NumeTurneu}"`);
    try {
      const parsedTaxa = parseFloat(data.TaxaStandardInscriere as string) || 0;
      const turneuNou = await this.turneuAccessor.addEntity({
        NumeTurneu: data.NumeTurneu,
        TaxaStandardInscriere: parsedTaxa,
        Status: data.Status,
        JocId: 1 // Hardcodat temporar pentru exemplul MVC
      });

      // Se adaugă automat o notificare când se creează un turneu nou
      if (this.notificareAccessor) {
        await this.notificareAccessor.addNotificare(
          'Turneu Nou Adăugat',
          `Turneul "${data.NumeTurneu}" a fost programat cu succes (Taxă: ${parsedTaxa} RON, Status: ${data.Status || 'Programat'}).`
        );
      }

      this.invalidateTurneuCache(turneuNou?.Id);
      this.logger.info(`[${this.instanceId}] Turneu creat prin MVC cu id=${turneuNou?.Id}`);
      return turneuNou;
    } catch (error) {
      this.logger.error(error, `Error on creating turneu "${data.NumeTurneu}" via MVC`);
      throw error;
    }
  }

  async updateFromMvc(id: number, data: UpdateTurneuDto): Promise<any> {
    this.logger.info(`[${this.instanceId}] updateFromMvc(${id}) apelat`);
    try {
      const updated = await this.turneuAccessor.updateEntity(id, {
        NumeTurneu: data.NumeTurneu,
        TaxaStandardInscriere: parseFloat(data.TaxaStandardInscriere as string) || 0,
        Status: data.Status
      });
      this.invalidateTurneuCache(id);
      this.logger.info(`[${this.instanceId}] Turneu actualizat prin MVC id=${id}`);
      return updated;
    } catch (error) {
      this.logger.error(error, `Error on updating turneu id=${id} via MVC`);
      throw error;
    }
  }

  async softDelete(id: number): Promise<any> {
    this.logger.info(`[${this.instanceId}] softDelete(${id}) apelat`);
    try {
      const existent = await this.turneuAccessor.getById(id);
      if (!existent) {
        this.logger.warn(`[${this.instanceId}] softDelete(${id}) eșuat - turneul nu a fost găsit`);
        throw new Error('Turneul nu a fost găsit sau este deja șters');
      }
      const deleted = await this.turneuAccessor.softDelete(id);
      this.invalidateTurneuCache(id);
      this.logger.info(`[${this.instanceId}] Turneu șters logic (softDelete) id=${id}`);
      return deleted;
    } catch (error) {
      this.logger.error(error, `Error on soft deleting turneu id=${id}`);
      throw error;
    }
  }

  // ==========================================
  // METODE PENTRU API CONTROLLER (Folosind DTO-uri pentru securitate/filtrare)
  // ==========================================

  /**
   * Rol DTO: Returnează doar câmpurile destinate consumatorului API extern,
   * ascunzând câmpurile interne precum 'IsDeleted' sau 'JocId'.
   */
  async getAllApiDtos(): Promise<TurneuApiDto[]> {
    this.logger.debug(`[${this.instanceId}] getAllApiDtos apelat (mapare în DTO)`);
    try {
      return await this.getOrSetCache<TurneuApiDto[]>('turnee_apidtos_all', async () => {
        const turnee = await this.turneuAccessor.getAll();
        return turnee.map(t => new TurneuApiDto(
          t.Id,
          t.NumeTurneu,
          t.TaxaStandardInscriere,
          t.Status || ''
        ));
      });
    } catch (error) {
      this.logger.error(error, 'Error on getting turnee API DTOs from db');
      throw error;
    }
  }

  async getApiDtoById(id: number): Promise<TurneuApiDto | null> {
    this.logger.debug(`[${this.instanceId}] getApiDtoById(${id}) apelat`);
    try {
      return await this.getOrSetCache<TurneuApiDto | null>(`turneu_apidto_${id}`, async () => {
        const turneu = await this.turneuAccessor.getById(id);
        if (!turneu) return null;
        return new TurneuApiDto(
          turneu.Id,
          turneu.NumeTurneu,
          turneu.TaxaStandardInscriere,
          turneu.Status || ''
        );
      });
    } catch (error) {
      this.logger.error(error, `Error on getting turneu API DTO id=${id} from db`);
      throw error;
    }
  }

  async createFromApi(data: CreateTurneuDto): Promise<any> {
    this.logger.info(`[${this.instanceId}] createFromApi apelat pentru "${data.NumeTurneu}"`);
    try {
      const parsedTaxa = parseFloat(data.TaxaStandardInscriere as string) || 0;
      const turneuNou = await this.turneuAccessor.addEntity({
        NumeTurneu: data.NumeTurneu,
        TaxaStandardInscriere: parsedTaxa,
        Status: data.Status,
        JocId: data.JocId ? parseInt(data.JocId as string) : 1
      });

      if (this.notificareAccessor) {
        await this.notificareAccessor.addNotificare(
          'Turneu Nou Adăugat (API)',
          `Turneul "${data.NumeTurneu}" a fost creat prin API (Taxă: ${parsedTaxa} RON).`
        );
      }

      this.invalidateTurneuCache(turneuNou?.Id);
      this.logger.info(`[${this.instanceId}] Turneu creat prin API cu id=${turneuNou?.Id}`);
      return turneuNou;
    } catch (error) {
      this.logger.error(error, `Error on creating turneu "${data.NumeTurneu}" via API`);
      throw error;
    }
  }

  async updateFromApi(id: number, data: UpdateTurneuDto): Promise<any> {
    this.logger.info(`[${this.instanceId}] updateFromApi(${id}) apelat`);
    try {
      const updated = await this.turneuAccessor.updateEntity(id, {
        NumeTurneu: data.NumeTurneu,
        TaxaStandardInscriere: parseFloat(data.TaxaStandardInscriere as string) || 0,
        Status: data.Status
      });
      this.invalidateTurneuCache(id);
      this.logger.info(`[${this.instanceId}] Turneu actualizat prin API id=${id}`);
      return updated;
    } catch (error) {
      this.logger.error(error, `Error on updating turneu id=${id} via API`);
      throw error;
    }
  }
}
