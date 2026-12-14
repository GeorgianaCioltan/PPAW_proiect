import crypto from 'crypto';
import { ICommandSender, IRabbitMqConnectionManager } from '../../interfaces/rabbitmq.interface';
import {
  RABBITMQ_QUEUES,
  setupInscriereQueueTopology
} from '../../shared/rabbitmq';
import { LogManager } from '../logger.service';

interface CommandSenderDependencies {
  rabbitMqManager: IRabbitMqConnectionManager;
}

/**
 * Producător de comenzi pentru cozile RabbitMQ (Exercițiul 2).
 * Coada este durabilă, mesajul este persistent, iar topologia include Dead Letter Queue.
 */
export class CommandSender implements ICommandSender {
  private readonly rabbitMqManager: IRabbitMqConnectionManager;
  private readonly logger = LogManager.getCurrentClassLogger('CommandSender');

  constructor(depsOrManager: CommandSenderDependencies | IRabbitMqConnectionManager) {
    this.rabbitMqManager =
      (depsOrManager as CommandSenderDependencies)?.rabbitMqManager ??
      (depsOrManager as IRabbitMqConnectionManager);
  }

  public async sendAsync<T extends object>(queueName: string, command: T): Promise<void> {
    const connection = await this.rabbitMqManager.getConnection();
    const channel = await connection.createConfirmChannel();

    try {
      if (queueName === RABBITMQ_QUEUES.INSCRIERE_EMAIL) {
        await setupInscriereQueueTopology(channel);
      } else {
        await channel.assertQueue(queueName, {
          durable: true,
          exclusive: false,
          autoDelete: false
        });
      }

      const messageId = crypto.randomUUID();
      const body = Buffer.from(JSON.stringify(command), 'utf8');

      channel.publish('', queueName, body, {
        persistent: true,
        messageId,
        contentType: 'application/json'
      });

      await channel.waitForConfirms();
      this.logger.info(
        `Comanda ${command.constructor.name} a fost trimisă către coada "${queueName}" (messageId=${messageId})`
      );
    } finally {
      await channel.close().catch(() => {});
    }
  }
}
