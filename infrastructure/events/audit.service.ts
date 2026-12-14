import fs from 'fs';
import path from 'path';
import { IAuditService } from '../../interfaces/events.interface';
import { ILogger } from '../../interfaces/logger.interface';
import { LogManager } from '../logger.service';

export interface AuditServiceOptions {
  auditFilePath?: string;
}

/**
 * Serviciu dedicat jurnalului de audit pentru evenimentele de domeniu.
 */
export class AuditService implements IAuditService {
  private readonly logger: ILogger = LogManager.getCurrentClassLogger('AuditService');
  private readonly auditFilePath: string;

  constructor(options?: AuditServiceOptions) {
    let resolvedPath: string | undefined;
    try {
      resolvedPath = options?.auditFilePath;
    } catch {
      // Dacă Awilix nu are înregistrat 'auditFilePath', păstrăm calea implicită
    }
    this.auditFilePath = resolvedPath ?? path.join(process.cwd(), 'logs', 'audit.log');
  }

  public log(message: string): void {
    const sanitized = String(message).replace(/[\r\n]+/g, ' ').trim();
    const entry = `${new Date().toISOString()} | AUDIT | ${sanitized}`;
    this.logger.info(sanitized);

    const dir = path.dirname(this.auditFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.appendFileSync(this.auditFilePath, `${entry}\n`, 'utf8');
  }
}
