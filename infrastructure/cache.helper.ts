import { ICache } from '../interfaces/cache.interface';
import { ILogger } from '../interfaces/logger.interface';

/**
 * Helper partajat pentru citirea din cache cu fallback în baza de date și populare automată.
 */
export async function getOrSetCache<T>(
  cacheManager: ICache,
  logger: ILogger,
  key: string,
  fetcher: () => Promise<T>,
  instanceId?: string
): Promise<T> {
  const prefix = instanceId ? `[${instanceId}] ` : '';

  if (cacheManager.isSet(key)) {
    const cached = cacheManager.get<T>(key);
    if (cached !== null) {
      logger.info(`${prefix}CACHE HIT -> key="${key}"`);
      return cached;
    }
  }

  logger.info(`${prefix}CACHE MISS -> key="${key}", preluare din baza de date`);
  const result = await fetcher();
  if (result !== null && result !== undefined) {
    cacheManager.set(key, result);
  }
  return result;
}

/**
 * Invalidează cheile de cache asociate turneelor, înscrierilor și notificărilor.
 */
export function invalidateTurneuCacheKeys(cacheManager: ICache, id?: number): void {
  cacheManager.removeByPattern('turnee_');
  cacheManager.removeByPattern('inscrieri_');
  cacheManager.removeByPattern('notificari_');
  if (id !== undefined) {
    cacheManager.remove(`turneu_viewmodel_${id}`);
    cacheManager.remove(`turneu_raw_${id}`);
    cacheManager.remove(`turneu_apidto_${id}`);
  }
}
