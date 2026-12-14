import { TurneuActualizat } from '../../../shared/messages/turneu-actualizat.event';
import {
  RABBITMQ_EXCHANGES,
  setupTurneeFanoutExchange
} from '../../../shared/rabbitmq';
import { IConsumer } from '../../../interfaces/events.interface';
import { IRabbitMqConnectionManager } from '../../../interfaces/rabbitmq.interface';
import { LogManager } from '../../logger.service';

interface TurneuUpdatedForwarderDependencies {
  rabbitMqManager: IRabbitMqConnectionManager;
}

/**
 * Consumator in-process (Exercițiul 3): redirecționează evenimentul TurneuActualizat
 * către exchange-ul fanout RabbitMQ (`evenimente.turnee`), astfel încât toate instanțele
 * aplicației web să își invalideze cache-ul local.
 */
export class TurneuUpdatedForwarder implements IConsumer<TurneuActualizat> {
  public readonly ExecutionPriority = 0;
  private readonly rabbitMqManager: IRabbitMqConnectionManager;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuUpdatedForwarder');

  constructor(depsOrManager: TurneuUpdatedForwarderDependencies | IRabbitMqConnectionManager) {
    this.rabbitMqManager =
      (depsOrManager as TurneuUpdatedForwarderDependencies)?.rabbitMqManager ??
      (depsOrManager as IRabbitMqConnectionManager);
  }

  public async handleEvent(eventMessage: TurneuActualizat): Promise<void> {
    const connection = await this.rabbitMqManager.getConnection();
    const channel = await connection.createConfirmChannel();

    try {
      await setupTurneeFanoutExchange(channel);
      const body = Buffer.from(JSON.stringify(eventMessage), 'utf8');

      channel.publish(RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE, '', body, {
        contentType: 'application/json'
      });

      await channel.waitForConfirms();
      this.logger.info(
        `Eveniment TurneuActualizat(TurneuId=${eventMessage.TurneuId}) publicat pe exchange-ul fanout "${RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE}"`
      );
    } finally {
      await channel.close().catch(() => {});
    }
  }
}
