import { Notificare } from '@prisma/client';
import { INotificareService } from '../interfaces/notificare.service.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { ICache } from '../interfaces/cache.interface';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { LogManager } from '../infrastructure/logger.service';
import { getOrSetCache } from '../infrastructure/cache.helper';
import { NotFoundError } from '../infrastructure/errors';
import { parsePositiveInt } from '../infrastructure/validation';

interface NotificareServiceDependencies {
  notificareAccessor: INotificareAccessor;
  cacheManager?: ICache;
}

export class NotificareService implements INotificareService {
  private notificareAccessor: INotificareAccessor;
  private cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('NotificareService');

  constructor(
    depsOrAccessor: NotificareServiceDependencies | INotificareAccessor,
    cacheManager?: ICache
  ) {
    this.notificareAccessor =
      (depsOrAccessor as NotificareServiceDependencies)?.notificareAccessor ??
      (depsOrAccessor as INotificareAccessor);
    this.cacheManager =
      (depsOrAccessor as NotificareServiceDependencies)?.cacheManager ??
      cacheManager ??
      new MemoryCacheService();
  }

  async getAll(): Promise<Notificare[]> {
    try {
      return await getOrSetCache<Notificare[]>(
        this.cacheManager,
        this.logger,
        'notificari_all',
        async () => await this.notificareAccessor.getAll()
      );
    } catch (error) {
      this.logger.error(error, 'Error on getting notificari from db');
      throw error;
    }
  }

  async hardDelete(id: number): Promise<Notificare> {
    const validId = parsePositiveInt(id, 'id');
    try {
      const deleted = await this.notificareAccessor.hardDelete(validId);
      if (!deleted) {
        throw new NotFoundError('Notificarea nu a fost găsită.');
      }
      this.cacheManager.removeByPattern('notificari_');
      this.logger.info(`Notificare ștearsă fizic (hardDelete) id=${validId}`);
      return deleted;
    } catch (error) {
      this.logger.error(error, `Error on hard deleting notificare id=${validId}`);
      throw error;
    }
  }
}
