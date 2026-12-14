import type { Channel, ConsumeMessage } from 'amqplib';
import { TurneuActualizat } from '../../shared/messages/turneu-actualizat.event';
import {
  RABBITMQ_EXCHANGES,
  setupTurneeFanoutExchange
} from '../../shared/rabbitmq';
import { ICache } from '../../interfaces/cache.interface';
import { IRabbitMqConnectionManager } from '../../interfaces/rabbitmq.interface';
import { invalidateTurneuCacheKeys } from '../cache.helper';
import { LogManager } from '../logger.service';

/**
 * Procesează un mesaj brut primit de la exchange-ul fanout `evenimente.turnee`
 * și invalidează cheile aferente din MemoryCache-ul instanței curente.
 */
export function handleTurneuFanoutMessage(
  msg: ConsumeMessage | null,
  cacheManager: ICache,
  instanceTag: string = String(process.env.PORT || process.pid)
): boolean {
  const logger = LogManager.getCurrentClassLogger('TurneuEventsSubscriber');
  if (!msg) {
    return false;
  }

  try {
    const json = msg.content.toString('utf8');
    const evt = JSON.parse(json) as Partial<TurneuActualizat>;
    if (typeof evt.TurneuId !== 'number' || !Number.isInteger(evt.TurneuId) || evt.TurneuId <= 0) {
      logger.warn(`[Instance:${instanceTag}] Mesaj invalid ignorat de pe "${RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE}": ${json}`);
      return false;
    }

    invalidateTurneuCacheKeys(cacheManager, evt.TurneuId);
    logger.info(
      `[Instance:${instanceTag}] Cache invalidat prin RabbitMQ fanout pentru TurneuId=${evt.TurneuId}`
    );
    return true;
  } catch (error) {
    logger.error(error, `[Instance:${instanceTag}] Eroare la deserializarea evenimentului TurneuActualizat`);
    return false;
  }
}

/**
 * Abonează fiecare instanță a aplicației la exchange-ul `evenimente.turnee` (Exercițiul 3),
 * utilizând o coadă exclusivă cu nume generat automat de broker și auto-delete la oprire.
 */
export class TurneuEventsSubscriber {
  private static activeChannel: Channel | null = null;
  private static readonly logger = LogManager.getCurrentClassLogger('TurneuEventsSubscriber');

  public static async startAsync(
    rabbitMqManager: IRabbitMqConnectionManager,
    cacheManager: ICache,
    instanceTag: string = String(process.env.PORT || process.pid)
  ): Promise<boolean> {
    if (process.env.RABBITMQ_ENABLED === 'false') {
      this.logger.info(`[Instance:${instanceTag}] Abonare RabbitMQ fanout sărită (RABBITMQ_ENABLED=false)`);
      return false;
    }

    try {
      const connection = await rabbitMqManager.getConnection();
      const channel = await connection.createChannel();
      await setupTurneeFanoutExchange(channel);

      // Coadă exclusivă, ștearsă automat când instanța se oprește
      const queue = await channel.assertQueue('', {
        exclusive: true,
        autoDelete: true,
        durable: false
      });

      await channel.bindQueue(queue.queue, RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE, '');

      await channel.consume(
        queue.queue,
        (msg) => {
          handleTurneuFanoutMessage(msg, cacheManager, instanceTag);
        },
        { noAck: true }
      );

      channel.on('close', () => {
        if (this.activeChannel === channel) {
          this.activeChannel = null;
        }
      });

      this.activeChannel = channel;
      this.logger.info(
        `[Instance:${instanceTag}] Abonat la exchange "${RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE}" prin coada exclusivă "${queue.queue}"`
      );
      return true;
    } catch (error) {
      this.logger.warn(
        `[Instance:${instanceTag}] RabbitMQ indisponibil la pornire — subscriber-ul fanout nu este activ (${error instanceof Error ? error.message : String(error)})`
      );
      return false;
    }
  }

  public static async stopAsync(): Promise<void> {
    const channel = this.activeChannel;
    this.activeChannel = null;
    if (channel) {
      await channel.close().catch(() => {});
    }
  }
}
