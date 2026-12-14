import readline from 'readline';
import amqplib, { Channel, ConsumeMessage } from 'amqplib';
import { loadEnv } from '../infrastructure/env.loader';
import { LogManager } from '../infrastructure/logger.service';
import { TrimiteEmailConfirmareInscriere } from '../shared/messages/trimite-email-confirmare-inscriere.command';
import {
  DEFAULT_RABBITMQ_URL,
  RABBITMQ_QUEUES,
  setupInscriereQueueTopology
} from '../shared/rabbitmq';

export type WorkerChannel = Pick<Channel, 'ack' | 'nack'>;

export interface ProcessCommandOptions {
  workerId?: string;
  delayMs?: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidCommand(cmd: Partial<TrimiteEmailConfirmareInscriere>): cmd is TrimiteEmailConfirmareInscriere {
  return (
    typeof cmd.InscriereId === 'number' &&
    Number.isInteger(cmd.InscriereId) &&
    cmd.InscriereId > 0 &&
    typeof cmd.Email === 'string' &&
    cmd.Email.includes('@') &&
    typeof cmd.Username === 'string' &&
    cmd.Username.trim().length > 0 &&
    typeof cmd.NumeTurneu === 'string' &&
    cmd.NumeTurneu.trim().length > 0
  );
}

/**
 * Procesează o comandă `TrimiteEmailConfirmareInscriere` primită de Worker.
 * Returnează `'acked'` la procesare cu succes, `'nacked'` dacă mesajul este respins către DLQ,
 * sau `'ignored'` dacă mesajul este null.
 */
export async function processInscriereCommandMessage(
  channel: WorkerChannel,
  msg: ConsumeMessage | null,
  options?: ProcessCommandOptions
): Promise<'acked' | 'nacked' | 'ignored'> {
  const logger = LogManager.getCurrentClassLogger('InscriereWorker');
  const workerId = options?.workerId ?? String(process.pid);
  const delayMs = options?.delayMs ?? Number(process.env.WORKER_DELAY_MS ?? 2000);

  if (!msg) {
    return 'ignored';
  }

  let parsed: Partial<TrimiteEmailConfirmareInscriere>;
  try {
    const json = msg.content.toString('utf8');
    parsed = JSON.parse(json) as Partial<TrimiteEmailConfirmareInscriere>;
  } catch (error) {
    logger.error(error, `[Worker:${workerId}] Mesaj JSON corupt -> trimitere către DLQ`);
    channel.nack(msg, false, false);
    return 'nacked';
  }

  if (!isValidCommand(parsed)) {
    logger.warn(
      `[Worker:${workerId}] Comandă invalidă (câmpuri lipsă sau email invalid) -> trimitere către DLQ`
    );
    channel.nack(msg, false, false);
    return 'nacked';
  }

  if (parsed.SimulareEroare) {
    logger.error(
      `[Worker:${workerId}] Eroare simulată la trimiterea emailului pentru înscrierea #${parsed.InscriereId} (${parsed.Email}) -> trimitere către DLQ`
    );
    channel.nack(msg, false, false);
    return 'nacked';
  }

  console.log(
    `[Worker:${workerId}] Procesez comanda de confirmare: Inscriere #${parsed.InscriereId} | ${parsed.Username} <${parsed.Email}> | Turneu: "${parsed.NumeTurneu}" (${parsed.TaxaFinala} RON)`
  );
  logger.info(
    `[Worker:${workerId}] Procesare comandă TrimiteEmailConfirmareInscriere InscriereId=${parsed.InscriereId} Email=${parsed.Email}`
  );

  if (delayMs > 0) {
    await delay(delayMs);
  }

  channel.ack(msg);
  console.log(
    `[Worker:${workerId}] Confirmare trimisă și mesaj confirmat (ack) pentru Inscriere #${parsed.InscriereId} (${parsed.Email})`
  );
  logger.info(
    `[Worker:${workerId}] Comandă finalizată (ack) InscriereId=${parsed.InscriereId}`
  );
  return 'acked';
}

async function startWorker(): Promise<void> {
  loadEnv();
  const logger = LogManager.getCurrentClassLogger('InscriereWorker');
  const workerId = `${process.pid}`;
  const rabbitUrl = process.env.RABBITMQ_URL || DEFAULT_RABBITMQ_URL;

  console.log(`[Worker:${workerId}] Conectare la RabbitMQ (${rabbitUrl})...`);
  const connection = await amqplib.connect(rabbitUrl, { timeout: 5000 });
  const channel = await connection.createChannel();

  await setupInscriereQueueTopology(channel);
  await channel.prefetch(1);

  let shuttingDown = false;
  const shutdown = async (reason: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`\n[Worker:${workerId}] Oprire worker (${reason})...`);
    logger.info(`[Worker:${workerId}] Oprire worker (${reason})`);
    await channel.close().catch(() => {});
    await connection.close().catch(() => {});
    process.exit(0);
  };

  await channel.consume(
    RABBITMQ_QUEUES.INSCRIERE_EMAIL,
    (msg) => {
      void processInscriereCommandMessage(channel, msg, { workerId }).catch((err) => {
        logger.error(err, `[Worker:${workerId}] Eroare neașteptată în consumator`);
        if (msg && !shuttingDown) {
          try {
            channel.nack(msg, false, false);
          } catch {
            // Canalul poate fi deja închis
          }
        }
      });
    },
    { noAck: false }
  );

  console.log(
    `[Worker:${workerId}] Worker pornit pe coada "${RABBITMQ_QUEUES.INSCRIERE_EMAIL}" (prefetch=1, autoAck=false). Apăsați Enter sau Ctrl+C pentru oprire.`
  );
  logger.info(
    `[Worker:${workerId}] Worker pornit pe coada "${RABBITMQ_QUEUES.INSCRIERE_EMAIL}"`
  );

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.once('line', () => {
      rl.close();
      void shutdown('Enter');
    });
  }
}

if (require.main === module) {
  startWorker().catch((error) => {
    const logger = LogManager.getCurrentClassLogger('InscriereWorker');
    logger.error(error, 'Worker-ul nu a putut porni');
    console.error('Worker-ul nu a putut porni:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
