import { loadEnv } from '../infrastructure/env.loader';
import { RabbitMqConnectionManager } from '../infrastructure/messaging/rabbitmq-connection.manager';
import { CommandSender } from '../infrastructure/messaging/command-sender';
import { TrimiteEmailConfirmareInscriere } from '../shared/messages/trimite-email-confirmare-inscriere.command';
import { RABBITMQ_QUEUES } from '../shared/rabbitmq/rabbitmq.constants';

async function main(): Promise<void> {
  loadEnv();
  const args = process.argv.slice(2);
  const includeDlq = args.includes('--dlq');
  const countArg = args.find((a) => a.startsWith('--count='));
  const count = countArg ? Math.max(1, Number(countArg.split('=')[1]) || 6) : 6;

  const rabbitMqManager = new RabbitMqConnectionManager();
  const sender = new CommandSender({ rabbitMqManager });

  try {
    console.log(`Trimit ${count} comenzi TrimiteEmailConfirmareInscriere către coada "${RABBITMQ_QUEUES.INSCRIERE_EMAIL}"...`);
    for (let i = 1; i <= count; i++) {
      const cmd = new TrimiteEmailConfirmareInscriere({
        InscriereId: 100 + i,
        TurneuId: 1,
        NumeTurneu: 'CLUTCH Major Cup',
        Username: `Jucator${i}`,
        Email: `jucator${i}@clutch.ro`,
        TaxaFinala: 50
      });
      await sender.sendAsync(RABBITMQ_QUEUES.INSCRIERE_EMAIL, cmd);
      console.log(`  [${i}/${count}] Trimisă comanda pentru Inscriere #${cmd.InscriereId}`);
    }

    if (includeDlq) {
      const poisonCmd = new TrimiteEmailConfirmareInscriere({
        InscriereId: 999,
        TurneuId: 1,
        NumeTurneu: 'CLUTCH Major Cup',
        Username: 'TestDLQ',
        Email: 'dlq-test@clutch.ro',
        TaxaFinala: 50,
        SimulareEroare: true
      });
      await sender.sendAsync(RABBITMQ_QUEUES.INSCRIERE_EMAIL, poisonCmd);
      console.log('  [DLQ] Trimisă comanda cu SimulareEroare=true (va ajunge în comenzi.inscriere.dlq).');
    }
  } finally {
    await rabbitMqManager.close();
  }
}

main().catch((error) => {
  console.error('Eroare la trimiterea comenzilor demo:', error instanceof Error ? error.message : error);
  process.exit(1);
});
