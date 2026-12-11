import { Sponsor } from '@prisma/client';
import { ISponsorService, CreateSponsorDto } from '../interfaces/sponsor.service.interface';
import { ISponsorAccessor } from '../interfaces/sponsor.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { getOrSetCache } from '../infrastructure/cache.helper';
import { NotFoundError } from '../infrastructure/errors';
import {
  parseOptionalNonNegativeNumber,
  parsePositiveInt,
  parseRequiredString
} from '../infrastructure/validation';

interface SponsorServiceDependencies {
  sponsorAccessor: ISponsorAccessor;
  cacheManager?: ICache;
}

export class SponsorService implements ISponsorService {
  private sponsorAccessor: ISponsorAccessor;
  private cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('SponsorService');

  constructor(
    depsOrAccessor: SponsorServiceDependencies | ISponsorAccessor,
    cacheManager?: ICache
  ) {
    this.sponsorAccessor =
      (depsOrAccessor as SponsorServiceDependencies)?.sponsorAccessor ??
      (depsOrAccessor as ISponsorAccessor);
    this.cacheManager =
      (depsOrAccessor as SponsorServiceDependencies)?.cacheManager ??
      cacheManager ??
      new MemoryCacheService();
  }

  private invalidateCache(id?: number): void {
    this.cacheManager.removeByPattern('sponsori_');
    if (id !== undefined) {
      this.cacheManager.remove(`sponsor_${id}`);
    }
  }

  async getAllActive(): Promise<Sponsor[]> {
    try {
      return await getOrSetCache<Sponsor[]>(
        this.cacheManager,
        this.logger,
        'sponsori_all',
        async () => await this.sponsorAccessor.getAll()
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting sponsori from db');
      throw error;
    }
  }

  async getActiveById(id: number): Promise<Sponsor | null> {
    const validId = parsePositiveInt(id, 'id');
    try {
      return await getOrSetCache<Sponsor | null>(
        this.cacheManager,
        this.logger,
        `sponsor_${validId}`,
        async () => await this.sponsorAccessor.getById(validId)
      );
    } catch (error) {
      this.logger.error(error, `Error on getting sponsor id=${validId} from db`);
      throw error;
    }
  }

  async createSponsor(data: CreateSponsorDto): Promise<Sponsor> {
    const numeSponsor = parseRequiredString(data?.NumeSponsor, 'NumeSponsor', 100);
    const sumaOferita = parseOptionalNonNegativeNumber(data?.SumaOferita, 'SumaOferita');

    try {
      const created = await this.sponsorAccessor.addEntity({
        NumeSponsor: numeSponsor,
        SumaOferita: sumaOferita
      });
      this.invalidateCache(created.Id);
      this.logger.info(`Sponsor creat cu id=${created.Id}`);
      return created;
    } catch (error) {
      this.logger.error(error, 'Error on creating sponsor in db');
      throw error;
    }
  }

  async softDelete(id: number): Promise<Sponsor> {
    const validId = parsePositiveInt(id, 'id');
    try {
      const deleted = await this.sponsorAccessor.softDelete(validId);
      if (!deleted) {
        throw new NotFoundError('Sponsorul nu a fost găsit sau este deja șters.');
      }
      this.invalidateCache(validId);
      this.logger.info(`Sponsor șters logic (softDelete) id=${validId}`);
      return deleted;
    } catch (error) {
      this.logger.error(error, `Error on soft deleting sponsor id=${validId}`);
      throw error;
    }
  }
}
