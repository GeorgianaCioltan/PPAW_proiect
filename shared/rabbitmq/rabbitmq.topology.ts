import type { Channel } from 'amqplib';
import {
  RABBITMQ_EXCHANGES,
  RABBITMQ_QUEUES,
  RABBITMQ_ROUTING_KEYS
} from './rabbitmq.constants';

export type RabbitMqTopologyChannel = Pick<Channel, 'assertExchange' | 'assertQueue' | 'bindQueue'>;

/**
 * Declară idempotent topologia cozii de comenzi pentru înscrieri,
 * împreună cu Dead Letter Exchange (`comenzi.dlx`) și Dead Letter Queue (`comenzi.inscriere.dlq`).
 */
export async function setupInscriereQueueTopology(channel: RabbitMqTopologyChannel): Promise<void> {
  await channel.assertExchange(RABBITMQ_EXCHANGES.COMENZI_DLX, 'direct', { durable: true });

  await channel.assertQueue(RABBITMQ_QUEUES.INSCRIERE_EMAIL_DLQ, {
    durable: true,
    exclusive: false,
    autoDelete: false
  });

  await channel.bindQueue(
    RABBITMQ_QUEUES.INSCRIERE_EMAIL_DLQ,
    RABBITMQ_EXCHANGES.COMENZI_DLX,
    RABBITMQ_ROUTING_KEYS.INSCRIERE_EMAIL_DLQ
  );

  await channel.assertQueue(RABBITMQ_QUEUES.INSCRIERE_EMAIL, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    arguments: {
      'x-dead-letter-exchange': RABBITMQ_EXCHANGES.COMENZI_DLX,
      'x-dead-letter-routing-key': RABBITMQ_ROUTING_KEYS.INSCRIERE_EMAIL_DLQ
    }
  });
}

/**
 * Declară exchange-ul de tip `fanout` pentru evenimentele de actualizare a turneelor.
 */
export async function setupTurneeFanoutExchange(channel: Pick<Channel, 'assertExchange'>): Promise<void> {
  await channel.assertExchange(RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE, 'fanout', { durable: true });
}
