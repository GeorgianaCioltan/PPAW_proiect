import { ICache } from '../interfaces/cache.interface';
import { LogManager } from './logger.service';

interface CacheEntry {
  serializedData: string;
  absoluteExpiration: number;
}

/**
 * Implementare MemoryCache (Laborator 11 - Etapa 1)
 * Adaptare a clasei MemoryCacheService (C# System.Runtime.Caching.MemoryCache)
 * pentru Node.js / TypeScript:
 * - stochează obiectele serializate JSON (echivalent BinaryFormatter/MemoryStream)
 * - suportă expirare absolută în minute (implicit 60 minute)
 * - folosește un store static partajat (echivalent MemoryCache.Default)
 */
export class MemoryCacheService implements ICache {
  private readonly _cacheTime: number;
  private readonly logger = LogManager.getCurrentClassLogger('MemoryCacheService');

  // Echivalentul lui MemoryCache.Default (o colecție partajată în memorie Key -> CacheEntry)
  private static readonly sharedCache = new Map<string, CacheEntry>();

  /**
   * @param depsOrCacheTime Durata de viață implicită în minute (implicit 60) sau obiect DI cradle
   */
  constructor(depsOrCacheTime?: { cacheTime?: number } | number) {
    let resolvedTime = 60;
    if (typeof depsOrCacheTime === 'number' && !Number.isNaN(depsOrCacheTime)) {
      resolvedTime = depsOrCacheTime;
    } else if (depsOrCacheTime && typeof depsOrCacheTime === 'object') {
      try {
        if (typeof depsOrCacheTime.cacheTime === 'number' && !Number.isNaN(depsOrCacheTime.cacheTime)) {
          resolvedTime = depsOrCacheTime.cacheTime;
        }
      } catch {
        // Dacă Awilix nu are înregistrat 'cacheTime', păstrăm valoarea implicită (60 min)
      }
    }
    this._cacheTime = resolvedTime;
  }

  protected get cache(): Map<string, CacheEntry> {
    return MemoryCacheService.sharedCache;
  }

  /**
   * Preia și deserializează valoarea asociată cheii specificate.
   */
  public get<T>(key: string): T | null {
    if (!this.isSet(key)) {
      return null;
    }

    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    return JSON.parse(entry.serializedData) as T;
  }

  /**
   * Adaugă cheia și obiectul serializat în cache cu politica de expirare absolută.
   */
  public set(key: string, objectData: unknown, cacheTime?: number): void {
    if (objectData === null || objectData === undefined) {
      return;
    }

    const ttlMinutes = cacheTime ?? this._cacheTime;
    const absoluteExpiration = Date.now() + ttlMinutes * 60 * 1000;
    const serializedData = JSON.stringify(objectData);

    this.cache.set(key, { serializedData, absoluteExpiration });
    this.logger.trace(`Cache SET key="${key}" (TTL: ${ttlMinutes} min)`);
  }

  /**
   * Verifică dacă există o valoare validă (neexpirată) pentru cheia dată.
   */
  public isSet(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) {
      return false;
    }

    if (Date.now() > entry.absoluteExpiration) {
      this.cache.delete(key);
      this.logger.trace(`Cache EXPIRED key="${key}" -> eliminat`);
      return false;
    }

    return true;
  }

  /**
   * Elimină valoarea asociată cheii specificate din cache.
   */
  public remove(key: string): void {
    if (this.cache.delete(key)) {
      this.logger.trace(`Cache REMOVE key="${key}"`);
    }
  }

  /**
   * Elimină toate intrările din cache ale căror chei încep cu pattern-ul dat.
   */
  public removeByPattern(pattern: string): void {
    let removedCount = 0;
    for (const key of Array.from(this.cache.keys())) {
      if (key.startsWith(pattern)) {
        this.cache.delete(key);
        removedCount++;
      }
    }
    if (removedCount > 0) {
      this.logger.trace(`Cache REMOVE_BY_PATTERN pattern="${pattern}" -> ${removedCount} chei eliminate`);
    }
  }

  /**
   * Golește toate datele din cache.
   */
  public clear(): void {
    const count = this.cache.size;
    this.cache.clear();
    this.logger.info(`Cache CLEAR -> ${count} chei eliminate`);
  }
}
