export const DEFAULT_RABBITMQ_URL = 'amqp://guest:guest@localhost:5672';

export const RABBITMQ_EXCHANGES = {
  TURNEU_EVENIMENTE: 'evenimente.turnee',
  COMENZI_DLX: 'comenzi.dlx'
} as const;

export const RABBITMQ_QUEUES = {
  INSCRIERE_EMAIL: 'comenzi.inscriere',
  INSCRIERE_EMAIL_DLQ: 'comenzi.inscriere.dlq'
} as const;

export const RABBITMQ_ROUTING_KEYS = {
  INSCRIERE_EMAIL_DLQ: 'comenzi.inscriere.dlq'
} as const;
