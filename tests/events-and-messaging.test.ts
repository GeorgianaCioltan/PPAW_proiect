import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { asClass, asValue, createContainer } from 'awilix';
import type { ChannelModel, ConfirmChannel, ConsumeMessage } from 'amqplib';
import { TurneuActualizat } from '../shared/messages/turneu-actualizat.event';
import { TrimiteEmailConfirmareInscriere } from '../shared/messages/trimite-email-confirmare-inscriere.command';
import {
  RABBITMQ_EXCHANGES,
  RABBITMQ_QUEUES,
  RABBITMQ_ROUTING_KEYS
} from '../shared/rabbitmq/rabbitmq.constants';
import { IConsumer } from '../interfaces/events.interface';
import { ILogger } from '../interfaces/logger.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { IRabbitMqConnectionManager } from '../interfaces/rabbitmq.interface';
import { AuditService } from '../infrastructure/events/audit.service';
import { ConsumerService, EventConsumerRegistry } from '../infrastructure/events/consumer.service';
import { EventPublisher } from '../infrastructure/events/event-publisher';
import { TurneuCacheEventConsumer } from '../infrastructure/events/consumers/turneu-cache-event.consumer';
import { TurneuAuditConsumer } from '../infrastructure/events/consumers/turneu-audit.consumer';
import { TurneuNotificareConsumer } from '../infrastructure/events/consumers/turneu-notificare.consumer';
import { TurneuUpdatedForwarder } from '../infrastructure/events/consumers/turneu-updated-forwarder.consumer';
import { handleTurneuFanoutMessage } from '../infrastructure/events/turneu-events.subscriber';
import { CommandSender } from '../infrastructure/messaging/command-sender';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { ContainerConfigurer } from '../infrastructure/container.configurer';
import { processInscriereCommandMessage, WorkerChannel } from '../worker/inscriere-worker';

function makeConsumeMessage(payload: unknown): ConsumeMessage {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return {
    content: Buffer.from(raw, 'utf8'),
    fields: {
      deliveryTag: 1,
      redelivered: false,
      exchange: '',
      routingKey: RABBITMQ_QUEUES.INSCRIERE_EMAIL,
      consumerTag: 'test-consumer'
    },
    properties: {
      contentType: 'application/json',
      contentEncoding: undefined,
      headers: {},
      deliveryMode: 2,
      priority: undefined,
      correlationId: undefined,
      replyTo: undefined,
      expiration: undefined,
      messageId: 'msg-1',
      timestamp: undefined,
      type: undefined,
      userId: undefined,
      appId: undefined,
      clusterId: undefined
    }
  };
}

describe('Exercițiul 1: Publish/Subscribe in-process', () => {
  it('execută consumatorii în ordinea ExecutionPriority și izolează excepțiile unui consumator', async () => {
    const executionOrder: string[] = [];
    const loggedErrors: string[] = [];

    const mockLogger: ILogger = {
      trace: () => {},
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: (_err, msg) => {
        loggedErrors.push(msg ?? '');
      }
    };

    const failingFirstConsumer: IConsumer<TurneuActualizat> = {
      ExecutionPriority: 1,
      handleEvent: () => {
        executionOrder.push('failing-1');
        throw new Error('Eroare simulată în consumator');
      }
    };

    const secondConsumer: IConsumer<TurneuActualizat> = {
      ExecutionPriority: 2,
      handleEvent: (evt) => {
        executionOrder.push(`second-${evt.TurneuId}`);
      }
    };

    const thirdConsumer: IConsumer<TurneuActualizat> = {
      ExecutionPriority: 3,
      handleEvent: (evt) => {
        executionOrder.push(`third-${evt.TurneuId}`);
      }
    };

    const container = createContainer();
    const registry: EventConsumerRegistry = new Map([
      // Înregistrați intenționat în ordine inversă pentru a verifica sortarea după ExecutionPriority
      [TurneuActualizat, ['c3', 'c1', 'c2']]
    ]);

    container.register({
      c1: asValue(failingFirstConsumer),
      c2: asValue(secondConsumer),
      c3: asValue(thirdConsumer),
      diScope: asValue(container),
      eventConsumerRegistry: asValue(registry),
      consumerService: asClass(ConsumerService).scoped()
    });

    const consumerService = container.resolve<ConsumerService>('consumerService');
    const publisher = new EventPublisher(consumerService, mockLogger);

    await publisher.publish(new TurneuActualizat(42));

    assert.deepEqual(executionOrder, ['failing-1', 'second-42', 'third-42']);
    assert.equal(loggedErrors.length, 1);
    assert.match(loggedErrors[0], /TurneuActualizat/);
  });

  it('invalidează cache-ul, scrie jurnalul de audit și creează notificare prin cei 3 consumatori', async () => {
    const tmpAuditFile = path.join(os.tmpdir(), `clutch-audit-test-${Date.now()}.log`);
    const createdNotifications: Array<{ titlu: string; mesaj: string }> = [];

    const cache = new MemoryCacheService({ isolated: true });
    cache.set('turnee_viewmodels_all', [{ Id: 7 }]);
    cache.set('turneu_viewmodel_7', { Id: 7 });
    cache.set('notificari_all', []);

    const mockNotifAccessor: INotificareAccessor = {
      getAll: async () => [],
      getById: async () => null,
      count: async () => 0,
      addNotificare: async (titlu, mesaj) => {
        createdNotifications.push({ titlu, mesaj });
        return { Id: 1, Titlu: titlu, Mesaj: mesaj, DataCreare: new Date() };
      },
      hardDelete: async () => null
    };

    const auditService = new AuditService({ auditFilePath: tmpAuditFile });
    const cacheConsumer = new TurneuCacheEventConsumer({ cacheManager: cache });
    const auditConsumer = new TurneuAuditConsumer({ auditService });
    const notifConsumer = new TurneuNotificareConsumer({
      notificareAccessor: mockNotifAccessor,
      cacheManager: cache
    });

    const container = createContainer();
    const registry: EventConsumerRegistry = new Map([
      [TurneuActualizat, ['notifConsumer', 'auditConsumer', 'cacheConsumer']]
    ]);
    container.register({
      cacheConsumer: asValue(cacheConsumer),
      auditConsumer: asValue(auditConsumer),
      notifConsumer: asValue(notifConsumer),
      diScope: asValue(container),
      eventConsumerRegistry: asValue(registry),
      consumerService: asClass(ConsumerService).scoped()
    });

    const publisher = new EventPublisher(container.resolve<ConsumerService>('consumerService'));
    await publisher.publish(new TurneuActualizat(7));

    assert.equal(cache.isSet('turnee_viewmodels_all'), false);
    assert.equal(cache.isSet('turneu_viewmodel_7'), false);
    assert.equal(cache.isSet('notificari_all'), false);
    assert.equal(createdNotifications.length, 1);
    assert.match(createdNotifications[0].mesaj, /#7/);

    const auditText = fs.readFileSync(tmpAuditFile, 'utf8');
    assert.match(auditText, /Turneul 7 a fost modificat/);
    fs.rmSync(tmpAuditFile, { force: true });
  });
});

describe('Exercițiul 2: Message Queue (CommandSender + Worker + DLQ)', () => {
  it('CommandSender declară topologia DLX/DLQ, coada durabilă și trimite mesaj persistent', async () => {
    const calls: Array<{ op: string; args: unknown[] }> = [];
    let channelClosed = false;

    const fakeConfirmChannel = {
      assertExchange: async (...args: unknown[]) => {
        calls.push({ op: 'assertExchange', args });
        return { exchange: String(args[0]) };
      },
      assertQueue: async (...args: unknown[]) => {
        calls.push({ op: 'assertQueue', args });
        return { queue: String(args[0]), messageCount: 0, consumerCount: 0 };
      },
      bindQueue: async (...args: unknown[]) => {
        calls.push({ op: 'bindQueue', args });
        return {};
      },
      publish: (...args: unknown[]) => {
        calls.push({ op: 'publish', args });
        return true;
      },
      waitForConfirms: async () => {
        calls.push({ op: 'waitForConfirms', args: [] });
      },
      close: async () => {
        channelClosed = true;
      }
    } as unknown as ConfirmChannel;

    const fakeManager: IRabbitMqConnectionManager = {
      isConnected: () => true,
      close: async () => {},
      getConnection: async () =>
        ({
          createConfirmChannel: async () => fakeConfirmChannel
        }) as unknown as ChannelModel
    };

    const sender = new CommandSender({ rabbitMqManager: fakeManager });
    const command = new TrimiteEmailConfirmareInscriere({
      InscriereId: 12,
      TurneuId: 3,
      NumeTurneu: 'Winter Cup',
      Username: 'RuiPaulino',
      Email: 'rui@test.ro',
      TaxaFinala: 75
    });

    await sender.sendAsync(RABBITMQ_QUEUES.INSCRIERE_EMAIL, command);

    assert.equal(channelClosed, true);
    assert.ok(
      calls.some(
        (c) =>
          c.op === 'assertExchange' &&
          c.args[0] === RABBITMQ_EXCHANGES.COMENZI_DLX &&
          c.args[1] === 'direct'
      )
    );
    assert.ok(
      calls.some(
        (c) =>
          c.op === 'assertQueue' &&
          c.args[0] === RABBITMQ_QUEUES.INSCRIERE_EMAIL_DLQ
      )
    );
    assert.ok(
      calls.some(
        (c) =>
          c.op === 'bindQueue' &&
          c.args[0] === RABBITMQ_QUEUES.INSCRIERE_EMAIL_DLQ &&
          c.args[1] === RABBITMQ_EXCHANGES.COMENZI_DLX &&
          c.args[2] === RABBITMQ_ROUTING_KEYS.INSCRIERE_EMAIL_DLQ
      )
    );

    const mainQueueAssert = calls.find(
      (c) => c.op === 'assertQueue' && c.args[0] === RABBITMQ_QUEUES.INSCRIERE_EMAIL
    );
    assert.ok(mainQueueAssert);
    assert.deepEqual(mainQueueAssert.args[1], {
      durable: true,
      exclusive: false,
      autoDelete: false,
      arguments: {
        'x-dead-letter-exchange': RABBITMQ_EXCHANGES.COMENZI_DLX,
        'x-dead-letter-routing-key': RABBITMQ_ROUTING_KEYS.INSCRIERE_EMAIL_DLQ
      }
    });

    const publishCall = calls.find((c) => c.op === 'publish');
    assert.ok(publishCall);
    assert.equal(publishCall.args[0], '');
    assert.equal(publishCall.args[1], RABBITMQ_QUEUES.INSCRIERE_EMAIL);
    const bodyJson = JSON.parse((publishCall.args[2] as Buffer).toString('utf8'));
    assert.equal(bodyJson.InscriereId, 12);
    assert.equal(bodyJson.Email, 'rui@test.ro');
    assert.equal((publishCall.args[3] as { persistent?: boolean }).persistent, true);
  });

  it('Worker confirmă (ack) comenzile valide și respinge spre DLQ (nack requeue=false) comenzile cu eroare', async () => {
    let ackCount = 0;
    let nackCalls: Array<{ allUpTo?: boolean; requeue?: boolean }> = [];

    const mockChannel: WorkerChannel = {
      ack: () => {
        ackCount += 1;
      },
      nack: (_msg, allUpTo, requeue) => {
        nackCalls.push({ allUpTo, requeue });
      }
    };

    const validMsg = makeConsumeMessage(
      new TrimiteEmailConfirmareInscriere({
        InscriereId: 55,
        TurneuId: 2,
        NumeTurneu: 'Spring Cup',
        Username: 'PlayerOne',
        Email: 'player1@clutch.ro',
        TaxaFinala: 50
      })
    );

    const okResult = await processInscriereCommandMessage(mockChannel, validMsg, {
      workerId: 'test',
      delayMs: 0
    });
    assert.equal(okResult, 'acked');
    assert.equal(ackCount, 1);
    assert.equal(nackCalls.length, 0);

    const poisonMsg = makeConsumeMessage(
      new TrimiteEmailConfirmareInscriere({
        InscriereId: 56,
        TurneuId: 2,
        NumeTurneu: 'Spring Cup',
        Username: 'BadPlayer',
        Email: 'bad@clutch.ro',
        TaxaFinala: 50,
        SimulareEroare: true
      })
    );

    const errResult = await processInscriereCommandMessage(mockChannel, poisonMsg, {
      workerId: 'test',
      delayMs: 0
    });
    assert.equal(errResult, 'nacked');
    assert.equal(ackCount, 1);
    assert.deepEqual(nackCalls, [{ allUpTo: false, requeue: false }]);

    const corruptMsg = makeConsumeMessage('{invalid json');
    const corruptResult = await processInscriereCommandMessage(mockChannel, corruptMsg, {
      workerId: 'test',
      delayMs: 0
    });
    assert.equal(corruptResult, 'nacked');
    assert.equal(nackCalls.length, 2);
  });
});

describe('Exercițiul 3: Publish/Subscribe prin RabbitMQ (Fanout)', () => {
  it('TurneuUpdatedForwarder publică TurneuActualizat pe exchange-ul fanout și ambele instanțe își invalidează cache-ul', async () => {
    let publishedExchange = '';
    let publishedRoutingKey = 'unexpected';
    let publishedBuffer: Buffer | null = null;
    let assertedType = '';

    const fakeConfirmChannel = {
      assertExchange: async (name: string, type: string) => {
        assert.equal(name, RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE);
        assertedType = type;
        return { exchange: name };
      },
      publish: (exchange: string, routingKey: string, body: Buffer) => {
        publishedExchange = exchange;
        publishedRoutingKey = routingKey;
        publishedBuffer = body;
        return true;
      },
      waitForConfirms: async () => {},
      close: async () => {}
    } as unknown as ConfirmChannel;

    const fakeManager: IRabbitMqConnectionManager = {
      isConnected: () => true,
      close: async () => {},
      getConnection: async () =>
        ({
          createConfirmChannel: async () => fakeConfirmChannel
        }) as unknown as ChannelModel
    };

    const forwarder = new TurneuUpdatedForwarder({ rabbitMqManager: fakeManager });
    await forwarder.handleEvent(new TurneuActualizat(9));

    assert.equal(assertedType, 'fanout');
    assert.equal(publishedExchange, RABBITMQ_EXCHANGES.TURNEU_EVENIMENTE);
    assert.equal(publishedRoutingKey, '');
    assert.ok(publishedBuffer);

    // Simulăm două instanțe separate (ex. port 3000 și port 3001), fiecare cu propriul MemoryCache
    const cacheInstance1 = new MemoryCacheService({ isolated: true });
    const cacheInstance2 = new MemoryCacheService({ isolated: true });

    cacheInstance1.set('turnee_viewmodels_all', [{ Id: 9 }]);
    cacheInstance1.set('turneu_viewmodel_9', { Id: 9 });
    cacheInstance2.set('turnee_apidtos_all', [{ id_turneu: 9 }]);
    cacheInstance2.set('turneu_apidto_9', { id_turneu: 9 });

    const fanoutMsg = makeConsumeMessage(JSON.parse((publishedBuffer as Buffer).toString('utf8')));
    assert.equal(handleTurneuFanoutMessage(fanoutMsg, cacheInstance1, '3000'), true);
    assert.equal(handleTurneuFanoutMessage(fanoutMsg, cacheInstance2, '3001'), true);

    assert.equal(cacheInstance1.isSet('turnee_viewmodels_all'), false);
    assert.equal(cacheInstance1.isSet('turneu_viewmodel_9'), false);
    assert.equal(cacheInstance2.isSet('turnee_apidtos_all'), false);
    assert.equal(cacheInstance2.isSet('turneu_apidto_9'), false);
  });

  it('ContainerConfigurer comută corect între modul inprocess (Ex 1) și broker (Ex 3)', async () => {
    const inProcessContainer = ContainerConfigurer.configureContainer(undefined, {
      eventPubSubMode: 'inprocess'
    });
    const inProcessConsumers = inProcessContainer
      .resolve<ConsumerService>('consumerService')
      .getConsumers(TurneuActualizat);
    assert.deepEqual(
      inProcessConsumers.map((c) => c.constructor.name),
      ['TurneuCacheEventConsumer', 'TurneuAuditConsumer', 'TurneuNotificareConsumer']
    );

    const brokerContainer = ContainerConfigurer.configureContainer(undefined, {
      eventPubSubMode: 'broker'
    });
    const brokerConsumers = brokerContainer
      .resolve<ConsumerService>('consumerService')
      .getConsumers(TurneuActualizat);
    assert.deepEqual(
      brokerConsumers.map((c) => c.constructor.name),
      ['TurneuUpdatedForwarder', 'TurneuAuditConsumer', 'TurneuNotificareConsumer']
    );

    await ContainerConfigurer.dispose();
  });
});
