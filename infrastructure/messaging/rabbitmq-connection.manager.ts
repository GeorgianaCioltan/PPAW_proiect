import amqplib, { ChannelModel } from 'amqplib';
import { IRabbitMqConnectionManager } from '../../interfaces/rabbitmq.interface';
import { DEFAULT_RABBITMQ_URL } from '../../shared/rabbitmq/rabbitmq.constants';
import { LogManager } from '../logger.service';

export interface RabbitMqConnectionOptions {
  url?: string;
  connectTimeoutMs?: number;
}

/**
 * Gestionează o singură conexiune AMQP reutilizabilă la nivelul întregii aplicații (Singleton).
 */
export class RabbitMqConnectionManager implements IRabbitMqConnectionManager {
  private readonly url: string;
  private readonly connectTimeoutMs: number;
  private connection: ChannelModel | null = null;
  private connectingPromise: Promise<ChannelModel> | null = null;
  private isClosing = false;
  private readonly logger = LogManager.getCurrentClassLogger('RabbitMqConnectionManager');

  constructor(options?: RabbitMqConnectionOptions) {
    this.url = options?.url || process.env.RABBITMQ_URL || DEFAULT_RABBITMQ_URL;
    this.connectTimeoutMs = options?.connectTimeoutMs ?? 2000;
  }

  public isConnected(): boolean {
    return this.connection !== null;
  }

  public async getConnection(): Promise<ChannelModel> {
    if (process.env.RABBITMQ_ENABLED === 'false') {
      throw new Error('RabbitMQ este dezactivat prin RABBITMQ_ENABLED=false.');
    }

    if (this.connection) {
      return this.connection;
    }

    if (this.connectingPromise) {
      return await this.connectingPromise;
    }

    this.connectingPromise = this.establishConnection();
    try {
      return await this.connectingPromise;
    } finally {
      this.connectingPromise = null;
    }
  }

  private async establishConnection(): Promise<ChannelModel> {
    this.isClosing = false;
    const conn = await amqplib.connect(this.url, { timeout: this.connectTimeoutMs });

    conn.on('error', (err) => {
      if (!this.isClosing) {
        this.logger.error(err, 'Eroare pe conexiunea RabbitMQ');
      }
      if (this.connection === conn) {
        this.connection = null;
      }
    });

    conn.on('close', () => {
      if (!this.isClosing) {
        this.logger.warn('Conexiunea RabbitMQ s-a închis neașteptat; se va reconecta la următoarea operație.');
      }
      if (this.connection === conn) {
        this.connection = null;
      }
    });

    this.connection = conn;
    this.logger.info('Conexiune RabbitMQ stabilită cu succes');
    return conn;
  }

  public async close(): Promise<void> {
    this.isClosing = true;
    const conn = this.connection;
    this.connection = null;
    if (conn) {
      try {
        await conn.close();
        this.logger.info('Conexiunea RabbitMQ a fost închisă');
      } catch (error) {
        this.logger.warn(`Închiderea conexiunii RabbitMQ a întâmpinat o avertizare: ${String(error)}`);
      }
    }
  }
}
