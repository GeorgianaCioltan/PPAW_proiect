import fs from 'fs';
import path from 'path';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { ILogger } from '../interfaces/logger.interface';

const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const customLevels = {
  levels: {
    fatal: 0,
    error: 1,
    warn: 2,
    info: 3,
    debug: 4,
    trace: 5
  },
  colors: {
    fatal: 'magenta',
    error: 'red',
    warn: 'yellow',
    info: 'green',
    debug: 'cyan',
    trace: 'gray'
  }
};

winston.addColors(customLevels.colors);
const levelColorizer = winston.format.colorize();

function sanitizeLogText(text: string): string {
  return text.replace(/[\r\n]+/g, ' ');
}

function buildPrintfFormat(colorizeLevel: boolean) {
  return winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, context, message, stack, ...rest }) => {
      const cls = context ? `[${context}] ` : '';
      const rawLevel = String(level);
      const paddedLevel = rawLevel.toUpperCase().padEnd(5);
      const displayLevel = colorizeLevel
        ? levelColorizer.colorize(rawLevel, paddedLevel)
        : paddedLevel;

      const extraKeys = Object.keys(rest);
      const metaStr = extraKeys.length > 0 ? ` | ${JSON.stringify(rest)}` : '';
      const safeMessage = sanitizeLogText(String(message ?? ''));
      const stackStr = stack ? `\n${stack}` : '';
      return `${timestamp} | ${displayLevel} | ${cls}${safeMessage}${metaStr}${stackStr}`;
    })
  );
}

/**
 * Configurare echivalentă NLog.config pentru Node.js/TypeScript folosind Winston:
 * - logs/log.txt: fișierul principal de loguri (minlevel="Trace")
 * - logs/log.YYYYMMDD.txt: arhivare/rotație zilnică după dată
 * - Console: afișare colorată în terminal fără coruperea secvențelor ANSI
 */
const baseWinstonLogger = winston.createLogger({
  levels: customLevels.levels,
  level: 'trace',
  format: buildPrintfFormat(false),
  transports: [
    new winston.transports.File({
      filename: path.join(logsDir, 'log.txt'),
      level: 'trace'
    }),
    new DailyRotateFile({
      dirname: logsDir,
      filename: 'log.%DATE%.txt',
      datePattern: 'YYYYMMDD',
      level: 'trace',
      maxFiles: '14d'
    }),
    new winston.transports.Console({
      level: 'debug',
      format: buildPrintfFormat(true)
    })
  ]
});

class WinstonClassLogger implements ILogger {
  constructor(private readonly className: string) {}

  trace(message: string, meta?: Record<string, unknown>): void {
    baseWinstonLogger.log('trace', message, { context: this.className, ...meta });
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    baseWinstonLogger.debug(message, { context: this.className, ...meta });
  }

  info(message: string, meta?: Record<string, unknown>): void {
    baseWinstonLogger.info(message, { context: this.className, ...meta });
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    baseWinstonLogger.warn(message, { context: this.className, ...meta });
  }

  error(errorOrMessage: unknown, message?: string, meta?: Record<string, unknown>): void {
    if (errorOrMessage instanceof Error) {
      const text = message ? `${message} -> ${errorOrMessage.message}` : errorOrMessage.message;
      baseWinstonLogger.error(text, {
        context: this.className,
        stack: errorOrMessage.stack,
        ...meta
      });
      return;
    }

    if (typeof errorOrMessage === 'string' && !message) {
      baseWinstonLogger.error(errorOrMessage, { context: this.className, ...meta });
      return;
    }

    const combined = message
      ? `${message} -> ${String(errorOrMessage)}`
      : String(errorOrMessage);
    baseWinstonLogger.error(combined, { context: this.className, ...meta });
  }
}

export class LogManager {
  public static getCurrentClassLogger(className: string): ILogger {
    return new WinstonClassLogger(className);
  }

  public static getLogger(className: string): ILogger {
    return new WinstonClassLogger(className);
  }
}
