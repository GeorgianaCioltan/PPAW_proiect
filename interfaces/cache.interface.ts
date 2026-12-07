export interface ICache {
  /** Returnează valoarea asociată cheii specificate din cache, sau null dacă lipsește/a expirat */
  get<T>(key: string): T | null;

  /** Adaugă cheia și obiectul serializat în cache cu durata de viață (în minute) */
  set(key: string, objectData: unknown, cacheTime?: number): void;

  /** Verifică dacă există o valoare validă (neexpirată) asociată cheii */
  isSet(key: string): boolean;

  /** Elimină din cache intrarea asociată cheii */
  remove(key: string): void;

  /** Elimină toate intrările ale căror chei încep cu prefixul/pattern-ul dat */
  removeByPattern(pattern: string): void;

  /** Golește complet cache-ul */
  clear(): void;
}
