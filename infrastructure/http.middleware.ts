import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { AppError, ValidationError } from './errors';
import { LogManager } from './logger.service';
import { parsePositiveInt } from './validation';

const httpLogger = LogManager.getCurrentClassLogger('HttpMiddleware');

const CSRF_COOKIE_NAME = '_csrf_token';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const name = part.slice(0, eqIdx).trim();
    const val = decodeURIComponent(part.slice(eqIdx + 1).trim());
    cookies[name] = val;
  }
  return cookies;
}

/**
 * Adaugă headere HTTP de securitate fără a bloca resursele Bootstrap / Google Fonts din view-uri.
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

/**
 * Protecție CSRF prin Double-Submit Cookie (cu cookie HttpOnly + SameSite=Lax)
 * pentru formularele MVC; rutele JSON `/api/*` rămân accesibile pentru Postman/fetch.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  let token = cookies[CSRF_COOKIE_NAME];

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/'
    });
  }

  res.locals.csrfToken = token;

  if (req.path.startsWith('/api/')) {
    return next();
  }

  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method.toUpperCase())) {
    return next();
  }

  const submittedToken = typeof req.body?._csrf === 'string' ? req.body._csrf : '';
  const cookieBuf = Buffer.from(token, 'utf8');
  const submittedBuf = Buffer.from(submittedToken, 'utf8');

  if (
    cookieBuf.length !== submittedBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, submittedBuf)
  ) {
    httpLogger.warn(`CSRF validation failed on ${req.method} ${req.originalUrl}`);
    res.status(403).send('Cerere respinsă: token CSRF invalid sau lipsă. Reîncărcați pagina.');
    return;
  }

  next();
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Rate limiter simplu în memorie pentru endpoint-urile `/api/*`.
 */
export function createApiRateLimiter(maxRequests: number = 120, windowMs: number = 60_000) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    existing.count += 1;
    if (existing.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        mesaj: 'Prea multe cereri către API. Încercați din nou mai târziu.'
      });
      return;
    }

    next();
  };
}

/**
 * Middleware reutilizabil pentru validarea parametrului `:id` din rute.
 */
export function validateIdParam(req: Request, _res: Response, next: NextFunction, rawId: string): void {
  try {
    (req as Request & { parsedId?: number }).parsedId = parsePositiveInt(rawId, 'id');
    next();
  } catch (error) {
    next(error);
  }
}

export function getValidatedId(req: Request): number {
  const cached = (req as Request & { parsedId?: number }).parsedId;
  if (typeof cached === 'number') {
    return cached;
  }
  return parsePositiveInt(req.params.id, 'id');
}

/**
 * Handler 404 pentru rute inexistente.
 */
export function notFoundHandler(req: Request, res: Response): void {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ mesaj: 'Endpoint API inexistent.' });
    return;
  }
  res.status(404).send('Pagina solicitată nu a fost găsită.');
}

/**
 * Middleware global de tratare a erorilor (elimină blocurile try/catch repetitive din controllere).
 */
export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isApi = req.path.startsWith('/api/');

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    httpLogger.warn(`JSON invalid primit la ${req.method} ${req.originalUrl}`);
    if (isApi) {
      res.status(400).json({ mesaj: 'Payload JSON invalid.' });
    } else {
      res.status(400).send('Date de intrare invalide.');
    }
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      httpLogger.error(err, `AppError ${err.statusCode} la ${req.method} ${req.originalUrl}`);
    } else {
      httpLogger.warn(`${err.statusCode} ${err.message} la ${req.method} ${req.originalUrl}`);
    }

    if (isApi) {
      res.status(err.statusCode).json({ mesaj: err.message });
    } else {
      res.status(err.statusCode).send(err.message);
    }
    return;
  }

  if (err instanceof ValidationError) {
    res.status(400).json({ mesaj: err.message });
    return;
  }

  httpLogger.error(err, `Eroare internă la ${req.method} ${req.originalUrl}`);
  if (isApi) {
    res.status(500).json({ mesaj: 'Eroare internă a serverului.' });
  } else {
    res.status(500).send('Eroare internă a serverului.');
  }
}
