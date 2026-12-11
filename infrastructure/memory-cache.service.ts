import { ICache } from '../interfaces/cache.interface';
import { LogManager } from './logger.service';

interface CacheEntry {
  serializedData: string;
  absoluteExpiration: number;
}

export interface MemoryCacheOptions {
  cacheTime?: number;
  maxEntries?: number;
  isolated?: boolean;
}

/**
 * Implementare MemoryCache (Laborator 11)
 * - stochează obiectele serializate JSON cu expirare absolută în minute (implicit 60 min)
 * - aplică limită maximă de intrări și curățare a cheilor expirate
 * - folosește implicit store-ul static partajat, sau un store izolat pentru teste unitare
 */
export class MemoryCacheService implements ICache {
  private readonly _cacheTime: number;
  private readonly _maxEntries: number;
  private readonly store: Map<string, CacheEntry>;
  private readonly logger = LogManager.getCurrentClassLogger('MemoryCacheService');

  private static readonly sharedCache = new Map<string, CacheEntry>();

  constructor(depsOrOptions?: MemoryCacheOptions | number) {
    let resolvedTime = 60;
    let resolvedMax = 1000;
    let isolated = false;

    if (typeof depsOrOptions === 'number' && Number.isFinite(depsOrOptions) && depsOrOptions > 0) {
      resolvedTime = depsOrOptions;
    } else if (depsOrOptions && typeof depsOrOptions === 'object') {
      try {
        if (
          typeof depsOrOptions.cacheTime === 'number' &&
          Number.isFinite(depsOrOptions.cacheTime) &&
          depsOrOptions.cacheTime > 0
        ) {
          resolvedTime = depsOrOptions.cacheTime;
        }
        if (
          typeof depsOrOptions.maxEntries === 'number' &&
          Number.isInteger(depsOrOptions.maxEntries) &&
          depsOrOptions.maxEntries > 0
        ) {
          resolvedMax = depsOrOptions.maxEntries;
        }
        isolated = Boolean(depsOrOptions.isolated);
      } catch {
        // Dacă Awilix nu are înregistrat 'cacheTime', păstrăm valorile implicite
      }
    }

    this._cacheTime = resolvedTime;
    this._maxEntries = resolvedMax;
    this.store = isolated ? new Map<string, CacheEntry>() : MemoryCacheService.sharedCache;
  }

  protected get cache(): Map<string, CacheEntry> {
    return this.store;
  }

  private purgeExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.absoluteExpiration) {
        this.cache.delete(key);
      }
    }
  }

  public get<T>(key: string): T | null {
    if (!this.isSet(key)) {
      return null;
    }

    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    try {
      return JSON.parse(entry.serializedData) as T;
    } catch (error) {
      this.cache.delete(key);
      this.logger.warn(`Cache CORRUPT key="${key}" -> eliminat`);
      return null;
    }
  }

  public set(key: string, objectData: unknown, cacheTime?: number): void {
    if (objectData === null || objectData === undefined) {
      return;
    }

    const ttlMinutes = cacheTime ?? this._cacheTime;
    if (!Number.isFinite(ttlMinutes) || ttlMinutes <= 0) {
      this.cache.delete(key);
      return;
    }

    if (this.cache.size >= this._maxEntries && !this.cache.has(key)) {
      this.purgeExpired();
      if (this.cache.size >= this._maxEntries) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey !== undefined) {
          this.cache.delete(oldestKey);
        }
      }
    }

    const absoluteExpiration = Date.now() + ttlMinutes * 60 * 1000;
    const serializedData = JSON.stringify(objectData);

    this.cache.set(key, { serializedData, absoluteExpiration });
    this.logger.trace(`Cache SET key="${key}" (TTL: ${ttlMinutes} min)`);
  }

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

  public remove(key: string): void {
    if (this.cache.delete(key)) {
      this.logger.trace(`Cache REMOVE key="${key}"`);
    }
  }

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

  public clear(): void {
    const count = this.cache.size;
    this.cache.clear();
    this.logger.info(`Cache CLEAR -> ${count} chei eliminate`);
  }
}
