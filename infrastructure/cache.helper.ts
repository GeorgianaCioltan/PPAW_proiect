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
