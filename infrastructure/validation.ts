import { ValidationError } from './errors';

export const ALLOWED_TURNEU_STATUSES = ['Programat', 'In Desfasurare', 'Finalizat'] as const;
export type TurneuStatus = (typeof ALLOWED_TURNEU_STATUSES)[number];

/**
 * Validează strict un ID întreg pozitiv (respinge "12abc", "NaN", "0", numere negative).
 */
export function parsePositiveInt(value: unknown, fieldName: string = 'id'): number {
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!/^\d+$/.test(raw)) {
    throw new ValidationError(`Parametrul "${fieldName}" trebuie să fie un număr întreg pozitiv.`);
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new ValidationError(`Parametrul "${fieldName}" trebuie să fie mai mare decât 0.`);
  }
  return parsed;
}

/**
 * Validează o sumă/taxă numerică >= 0 (respinge NaN, Infinity și valori negative).
 */
export function parseNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) {
      throw new ValidationError(`Câmpul "${fieldName}" trebuie să fie un număr valid (>= 0).`);
    }
    return Math.round(value * 100) / 100;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new ValidationError(`Câmpul "${fieldName}" este obligatoriu.`);
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new ValidationError(`Câmpul "${fieldName}" trebuie să fie un număr valid (>= 0).`);
    }
    return Math.round(parsed * 100) / 100;
  }

  throw new ValidationError(`Câmpul "${fieldName}" trebuie să fie un număr valid (>= 0).`);
}

/**
 * Validează o sumă opțională >= 0 (empty string / null / undefined -> null).
 */
export function parseOptionalNonNegativeNumber(value: unknown, fieldName: string): number | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }
  return parseNonNegativeNumber(value, fieldName);
}

/**
 * Validează un string obligatoriu cu lungime maximă.
 */
export function parseRequiredString(value: unknown, fieldName: string, maxLength: number = 100): string {
  if (typeof value !== 'string') {
    throw new ValidationError(`Câmpul "${fieldName}" este obligatoriu.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ValidationError(`Câmpul "${fieldName}" nu poate fi gol.`);
  }
  if (trimmed.length > maxLength) {
    throw new ValidationError(`Câmpul "${fieldName}" nu poate depăși ${maxLength} de caractere.`);
  }
  return trimmed;
}

/**
 * Validează statusul unui turneu dintr-o listă de valori permise.
 */
export function parseTurneuStatus(value: unknown, defaultStatus: TurneuStatus = 'Programat'): TurneuStatus {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return defaultStatus;
  }
  if (typeof value !== 'string') {
    throw new ValidationError('Statusul turneului este invalid.');
  }
  const trimmed = value.trim();
  if (!(ALLOWED_TURNEU_STATUSES as readonly string[]).includes(trimmed)) {
    throw new ValidationError(
      `Status invalid "${trimmed}". Valori permise: ${ALLOWED_TURNEU_STATUSES.join(', ')}.`
    );
  }
  return trimmed as TurneuStatus;
}

/**
 * Parsează un câmp boolean provenit din JSON sau formular HTML (checkbox).
 */
export function parseBooleanFlag(value: unknown, defaultIfUndefined: boolean): boolean {
  if (value === undefined || value === null) {
    return defaultIfUndefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'on') {
      return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'off' || normalized === '') {
      return false;
    }
  }
  throw new ValidationError('Valoare booleană invalidă pentru câmpul "EstePublic".');
}
