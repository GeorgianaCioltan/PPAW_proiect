import { Turneu } from '@prisma/client';
import { ITurneuService } from '../interfaces/turneu.service.interface';
import { ITurneuAccessor } from '../interfaces/turneu.accessor.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { IEventPublisher } from '../interfaces/events.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { getOrSetCache, invalidateTurneuCacheKeys } from '../infrastructure/cache.helper';
import { NotFoundError, ValidationError } from '../infrastructure/errors';
import { TurneuActualizat } from '../shared/messages/turneu-actualizat.event';
import {
  parseBooleanFlag,
  parseNonNegativeNumber,
  parsePositiveInt,
  parseRequiredString,
  parseTurneuStatus
} from '../infrastructure/validation';
import { TurneuViewModel } from '../turneu.model';
import { TurneuApiDto, CreateTurneuDto, UpdateTurneuDto } from '../turneu.dto';

interface TurneuServiceDependencies {
  turneuAccessor: ITurneuAccessor;
  notificareAccessor?: INotificareAccessor;
  cacheManager?: ICache;
  eventPublisher?: IEventPublisher;
}

export class TurneuService implements ITurneuService {
  private turneuAccessor: ITurneuAccessor;
  private cacheManager: ICache;
  private eventPublisher?: IEventPublisher;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuService');
  public readonly instanceId: string;

  constructor(
    depsOrAccessor: TurneuServiceDependencies | ITurneuAccessor,
    _notificareAccessor?: INotificareAccessor,
    cacheManager?: ICache,
    eventPublisher?: IEventPublisher
  ) {
    this.turneuAccessor =
      (depsOrAccessor as TurneuServiceDependencies)?.turneuAccessor ??
      (depsOrAccessor as ITurneuAccessor);
    this.cacheManager =
      (depsOrAccessor as TurneuServiceDependencies)?.cacheManager ??
      cacheManager ??
      new MemoryCacheService();
    this.eventPublisher =
      (depsOrAccessor as TurneuServiceDependencies)?.eventPublisher ?? eventPublisher;

    this.instanceId = Math.random().toString(36).substring(7);
    this.logger.debug(`INSTANȚIERE NOUĂ -> instanceId: "${this.instanceId}"`);
  }

  private toViewModel(t: Turneu): TurneuViewModel {
    return new TurneuViewModel(
      t.Id,
      t.NumeTurneu,
      Number(t.TaxaStandardInscriere),
      t.Status || 'Programat',
      Boolean(t.EstePublic)
    );
  }

  private toApiDto(t: Turneu): TurneuApiDto {
    return new TurneuApiDto(
      t.Id,
      t.NumeTurneu,
      t.TaxaStandardInscriere,
      t.Status || 'Necunoscut',
      Boolean(t.EstePublic)
    );
  }

  private invalidateTurneuCache(id?: number): void {
    invalidateTurneuCacheKeys(this.cacheManager, id);
    this.logger.info(
      `[${this.instanceId}] Cache invalidat pentru turnee${id !== undefined ? ` (id=${id})` : ''}, înscrieri și notificări`
    );
  }

  private async resolveJocId(rawJocId?: number | string): Promise<number> {
    if (rawJocId !== undefined && rawJocId !== null && String(rawJocId).trim() !== '') {
      const jocId = parsePositiveInt(rawJocId, 'JocId');
      const exists = await this.turneuAccessor.jocExists(jocId);
      if (!exists) {
        throw new ValidationError(`Jocul cu Id=${jocId} nu există.`);
      }
      return jocId;
    }

    const defaultJocId = await this.turneuAccessor.findDefaultJocId();
    if (defaultJocId === null) {
      throw new ValidationError('Nu există niciun joc definit în baza de date pentru asocierea turneului.');
    }
    return defaultJocId;
  }

  private async createTurneuInternal(
    data: CreateTurneuDto,
    source: 'MVC' | 'API',
    defaultEstePublic: boolean
  ): Promise<Turneu> {
    const numeTurneu = parseRequiredString(data?.NumeTurneu, 'NumeTurneu', 100);
    const parsedTaxa = parseNonNegativeNumber(data?.TaxaStandardInscriere, 'TaxaStandardInscriere');
    const status = parseTurneuStatus(data?.Status, 'Programat');
    const estePublic = parseBooleanFlag(data?.EstePublic, defaultEstePublic);
    const jocId = await this.resolveJocId(data?.JocId);

    const notification =
      source === 'API'
        ? {
            Titlu: 'Turneu Nou Adăugat (API)',
            Mesaj: `Turneul "${numeTurneu}" a fost creat prin API (Taxă: ${parsedTaxa} RON, Status: ${status}).`
          }
        : {
            Titlu: 'Turneu Nou Adăugat',
            Mesaj: `Turneul "${numeTurneu}" a fost programat cu succes (Taxă: ${parsedTaxa} RON, Status: ${status}).`
          };

    const turneuNou = await this.turneuAccessor.createWithNotification(
      {
        NumeTurneu: numeTurneu,
        TaxaStandardInscriere: parsedTaxa,
        Status: status,
        EstePublic: estePublic,
        JocId: jocId
      },
      notification
    );

    this.invalidateTurneuCache(turneuNou.Id);
    this.logger.info(`[${this.instanceId}] Turneu creat prin ${source} cu id=${turneuNou.Id}`);
    return turneuNou;
  }

  private async updateTurneuInternal(
    id: number,
    data: UpdateTurneuDto,
    source: 'MVC' | 'API',
    preservePublicIfOmitted: boolean
  ): Promise<Turneu> {
    const validId = parsePositiveInt(id, 'id');
    const existent = await this.turneuAccessor.getById(validId);
    if (!existent) {
      this.logger.warn(`[${this.instanceId}] updateFrom${source}(${validId}) eșuat - turneu inexistent sau șters`);
      throw new NotFoundError('Turneul nu a fost găsit sau este șters.');
    }

    const numeTurneu = parseRequiredString(data?.NumeTurneu, 'NumeTurneu', 100);
    const parsedTaxa = parseNonNegativeNumber(data?.TaxaStandardInscriere, 'TaxaStandardInscriere');
    const status = parseTurneuStatus(data?.Status, 'Programat');
    const estePublic =
      preservePublicIfOmitted && data?.EstePublic === undefined
        ? Boolean(existent.EstePublic)
        : parseBooleanFlag(data?.EstePublic, false);

    const updated = await this.turneuAccessor.updateEntity(validId, {
      NumeTurneu: numeTurneu,
      TaxaStandardInscriere: parsedTaxa,
      Status: status,
      EstePublic: estePublic
    });

    if (!updated) {
      throw new NotFoundError('Turneul nu a fost găsit sau este șters.');
    }

    if (this.eventPublisher) {
      await this.eventPublisher.publish(new TurneuActualizat(validId));
    } else {
      this.invalidateTurneuCache(validId);
    }
    this.logger.info(`[${this.instanceId}] Turneu actualizat prin ${source} id=${validId}`);
    return updated;
  }

  // ==========================================
  // METODE PENTRU MVC CONTROLLER
  // ==========================================

  async getAllViewModels(): Promise<TurneuViewModel[]> {
    this.logger.debug(`[${this.instanceId}] getAllViewModels apelat`);
    try {
      return await getOrSetCache<TurneuViewModel[]>(
        this.cacheManager,
        this.logger,
        'turnee_viewmodels_all',
        async () => {
          const turnee = await this.turneuAccessor.getAll();
          return turnee.map(t => this.toViewModel(t));
        },
        this.instanceId
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting turnee viewmodels from db');
      throw error;
    }
  }

  async getViewModelById(id: number): Promise<TurneuViewModel | null> {
    const validId = parsePositiveInt(id, 'id');
    this.logger.debug(`[${this.instanceId}] getViewModelById(${validId}) apelat`);
    try {
      return await getOrSetCache<TurneuViewModel | null>(
        this.cacheManager,
        this.logger,
        `turneu_viewmodel_${validId}`,
        async () => {
          const turneu = await this.turneuAccessor.getById(validId);
          return turneu ? this.toViewModel(turneu) : null;
        },
        this.instanceId
      );
    } catch (error) {
      this.logger.error(error, `Error on getting turneu viewmodel id=${validId} from db`);
      throw error;
    }
  }

  async getRawById(id: number): Promise<Turneu | null> {
    const validId = parsePositiveInt(id, 'id');
    this.logger.debug(`[${this.instanceId}] getRawById(${validId}) apelat`);
    try {
      return await getOrSetCache<Turneu | null>(
        this.cacheManager,
        this.logger,
        `turneu_raw_${validId}`,
        async () => await this.turneuAccessor.getById(validId),
        this.instanceId
      );
    } catch (error) {
      this.logger.error(error, `Error on getting raw turneu id=${validId} from db`);
      throw error;
    }
  }

  async createFromMvc(data: CreateTurneuDto): Promise<Turneu> {
    this.logger.info(`[${this.instanceId}] createFromMvc apelat`);
    try {
      return await this.createTurneuInternal(data, 'MVC', false);
    } catch (error) {
      this.logger.error(error, 'Error on creating turneu via MVC');
      throw error;
    }
  }

  async updateFromMvc(id: number, data: UpdateTurneuDto): Promise<Turneu> {
    this.logger.info(`[${this.instanceId}] updateFromMvc(${id}) apelat`);
    try {
      return await this.updateTurneuInternal(id, data, 'MVC', false);
    } catch (error) {
      this.logger.error(error, `Error on updating turneu id=${id} via MVC`);
      throw error;
    }
  }

  async softDelete(id: number): Promise<Turneu> {
    const validId = parsePositiveInt(id, 'id');
    this.logger.info(`[${this.instanceId}] softDelete(${validId}) apelat`);
    try {
      const deleted = await this.turneuAccessor.softDelete(validId);
      if (!deleted) {
        this.logger.warn(`[${this.instanceId}] softDelete(${validId}) eșuat - turneul nu a fost găsit`);
        throw new NotFoundError('Turneul nu a fost găsit sau este deja șters.');
      }
      this.invalidateTurneuCache(validId);
      this.logger.info(`[${this.instanceId}] Turneu șters logic (softDelete) id=${validId}`);
      return deleted;
    } catch (error) {
      this.logger.error(error, `Error on soft deleting turneu id=${validId}`);
      throw error;
    }
  }

  // ==========================================
  // METODE PENTRU API CONTROLLER (DTO Security)
  // ==========================================

  async getAllApiDtos(): Promise<TurneuApiDto[]> {
    this.logger.debug(`[${this.instanceId}] getAllApiDtos apelat (mapare în DTO)`);
    try {
      return await getOrSetCache<TurneuApiDto[]>(
        this.cacheManager,
        this.logger,
        'turnee_apidtos_all',
        async () => {
          const turnee = await this.turneuAccessor.getAll();
          return turnee.map(t => this.toApiDto(t));
        },
        this.instanceId
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting turnee API DTOs from db');
      throw error;
    }
  }

  async getApiDtoById(id: number): Promise<TurneuApiDto | null> {
    const validId = parsePositiveInt(id, 'id');
    this.logger.debug(`[${this.instanceId}] getApiDtoById(${validId}) apelat`);
    try {
      return await getOrSetCache<TurneuApiDto | null>(
        this.cacheManager,
        this.logger,
        `turneu_apidto_${validId}`,
        async () => {
          const turneu = await this.turneuAccessor.getById(validId);
          return turneu ? this.toApiDto(turneu) : null;
        },
        this.instanceId
      );
    } catch (error) {
      this.logger.error(error, `Error on getting turneu API DTO id=${validId} from db`);
      throw error;
    }
  }

  async createFromApi(data: CreateTurneuDto): Promise<TurneuApiDto> {
    this.logger.info(`[${this.instanceId}] createFromApi apelat`);
    try {
      const created = await this.createTurneuInternal(data, 'API', true);
      return this.toApiDto(created);
    } catch (error) {
      this.logger.error(error, 'Error on creating turneu via API');
      throw error;
    }
  }

  async updateFromApi(id: number, data: UpdateTurneuDto): Promise<TurneuApiDto> {
    this.logger.info(`[${this.instanceId}] updateFromApi(${id}) apelat`);
    try {
      const updated = await this.updateTurneuInternal(id, data, 'API', true);
      return this.toApiDto(updated);
    } catch (error) {
      this.logger.error(error, `Error on updating turneu id=${id} via API`);
      throw error;
    }
  }
}
