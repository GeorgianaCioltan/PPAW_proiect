import {
  createContainer,
  asClass,
  asValue,
  Lifetime,
  type LifetimeType,
  AwilixContainer
} from 'awilix';
import { PrismaClient } from '@prisma/client';
import { loadEnv } from './env.loader';
import { TurneuActualizat } from '../shared/messages/turneu-actualizat.event';

// Accessors (Data Access Layer)
import { TurneuAccessor } from '../turneu.accessor';
import { InscriereAccessor } from '../inscriere.accessor';
import { NotificareAccessor } from '../notificare.accessor';
import { SponsorAccessor } from '../sponsor.accessor';

// Infrastructure (Cache & Logging - Laborator 11)
import { MemoryCacheService } from './memory-cache.service';
import { LogManager } from './logger.service';

// Infrastructure (Events & RabbitMQ - Laborator 13)
import { AuditService } from './events/audit.service';
import { ConsumerService, EventConsumerRegistry } from './events/consumer.service';
import { EventPublisher } from './events/event-publisher';
import { TurneuEventsSubscriber } from './events/turneu-events.subscriber';
import { TurneuCacheEventConsumer } from './events/consumers/turneu-cache-event.consumer';
import { TurneuAuditConsumer } from './events/consumers/turneu-audit.consumer';
import { TurneuNotificareConsumer } from './events/consumers/turneu-notificare.consumer';
import { TurneuUpdatedForwarder } from './events/consumers/turneu-updated-forwarder.consumer';
import { RabbitMqConnectionManager } from './messaging/rabbitmq-connection.manager';
import { CommandSender } from './messaging/command-sender';

// Services (Business Layer)
import { TurneuService } from '../services/turneu.service';
import { InscriereService } from '../services/inscriere.service';
import { SponsorService } from '../services/sponsor.service';
import { NotificareService } from '../services/notificare.service';

// Controllers (Presentation Layer)
import { TurneuController } from '../turneu.controller';
import { InscriereController } from '../inscriere.controller';
import { InscriereApiController } from '../inscriere.api.controller';
import { TurneuApiController } from '../turneu.api.controller';
import { SponsorController } from '../sponsor.controller';
import { NotificareController } from '../notificare.controller';

/**
 * CONFIGURARE LIFETIME PENTRU SERVICII (Laboratorul 10 - Exercițiul 3)
 * Valori posibile: Lifetime.SINGLETON, Lifetime.SCOPED, Lifetime.TRANSIENT
 */
export const CURRENT_LIFETIME: LifetimeType = Lifetime.SCOPED;

export type EventPubSubMode = 'inprocess' | 'broker';

export interface ContainerOptions {
  eventPubSubMode?: EventPubSubMode;
}

export class ContainerConfigurer {
  private static container: AwilixContainer | undefined;
  private static prismaInstance: PrismaClient | undefined;
  private static rabbitMqManagerInstance: RabbitMqConnectionManager | undefined;
  private static readonly logger = LogManager.getCurrentClassLogger('ContainerConfigurer');

  public static configureContainer(
    serviceLifetime: LifetimeType = CURRENT_LIFETIME,
    options?: ContainerOptions
  ): AwilixContainer {
    loadEnv();

    if (this.prismaInstance) {
      void this.prismaInstance.$disconnect().catch(() => {});
    }
    if (this.rabbitMqManagerInstance) {
      void this.rabbitMqManagerInstance.close().catch(() => {});
    }

    const prisma = new PrismaClient();
    this.prismaInstance = prisma;

    const rabbitMqManager = new RabbitMqConnectionManager();
    this.rabbitMqManagerInstance = rabbitMqManager;

    const mode: EventPubSubMode =
      options?.eventPubSubMode ??
      (process.env.EVENT_PUBSUB_MODE === 'inprocess' ? 'inprocess' : 'broker');

    const container = createContainer();
    this.logger.info(
      `Configurare DI container cu Service Lifetime = ${serviceLifetime}, EventPubSubMode = ${mode}`
    );

    // 1. Infrastructure, Database Context & RabbitMQ Connection (Singleton)
    container.register({
      prisma: asValue(prisma),
      cacheTime: asValue(60),
      cacheManager: asClass(MemoryCacheService).singleton(),
      logger: asValue(LogManager.getCurrentClassLogger('EventPublisher')),
      auditService: asClass(AuditService).singleton(),
      rabbitMqManager: asValue(rabbitMqManager),
      commandSender: asClass(CommandSender).singleton(),
      diScope: asValue(container)
    });

    // 2. Data Access Layer (Singleton)
    container.register({
      turneuAccessor: asClass(TurneuAccessor).singleton(),
      inscriereAccessor: asClass(InscriereAccessor).singleton(),
      notificareAccessor: asClass(NotificareAccessor).singleton(),
      sponsorAccessor: asClass(SponsorAccessor).singleton()
    });

    // 3. Events & Pub/Sub Consumers (Laborator 13 - Exercițiul 1 & Exercițiul 3)
    const eventConsumerRegistry: EventConsumerRegistry = new Map();
    if (mode === 'inprocess') {
      // Exercițiul 1: invalidare cache in-process + audit + notificare
      eventConsumerRegistry.set(TurneuActualizat, [
        'turneuCacheEventConsumer',
        'turneuAuditConsumer',
        'turneuNotificareConsumer'
      ]);
    } else {
      // Exercițiul 3: consumatorul in-process pentru cache este scos;
      // TurneuUpdatedForwarder trimite evenimentul către exchange-ul fanout RabbitMQ
      eventConsumerRegistry.set(TurneuActualizat, [
        'turneuUpdatedForwarder',
        'turneuAuditConsumer',
        'turneuNotificareConsumer'
      ]);
    }

    container.register({
      eventConsumerRegistry: asValue(eventConsumerRegistry),
      turneuCacheEventConsumer: asClass(TurneuCacheEventConsumer).scoped(),
      turneuAuditConsumer: asClass(TurneuAuditConsumer).scoped(),
      turneuNotificareConsumer: asClass(TurneuNotificareConsumer).scoped(),
      turneuUpdatedForwarder: asClass(TurneuUpdatedForwarder).scoped(),
      consumerService: asClass(ConsumerService).scoped(),
      eventPublisher: asClass(EventPublisher).scoped()
    });

    // 4. Business Layer (durată de viață configurabilă)
    container.register({
      turneuService: asClass(TurneuService).setLifetime(serviceLifetime),
      inscriereService: asClass(InscriereService).setLifetime(serviceLifetime),
      sponsorService: asClass(SponsorService).setLifetime(serviceLifetime),
      notificareService: asClass(NotificareService).setLifetime(serviceLifetime)
    });

    // 5. Presentation Layer (Scoped per cerere HTTP)
    container.register({
      turneuController: asClass(TurneuController).scoped(),
      turneuApiController: asClass(TurneuApiController).scoped(),
      inscriereController: asClass(InscriereController).scoped(),
      inscriereApiController: asClass(InscriereApiController).scoped(),
      sponsorController: asClass(SponsorController).scoped(),
      notificareController: asClass(NotificareController).scoped()
    });

    this.container = container;
    return container;
  }

  public static getContainer(): AwilixContainer {
    if (!this.container) {
      return this.configureContainer();
    }
    return this.container;
  }

  public static async dispose(): Promise<void> {
    await TurneuEventsSubscriber.stopAsync();
    if (this.rabbitMqManagerInstance) {
      await this.rabbitMqManagerInstance.close();
      this.rabbitMqManagerInstance = undefined;
    }
    if (this.prismaInstance) {
      await this.prismaInstance.$disconnect();
      this.prismaInstance = undefined;
    }
    if (this.container) {
      await this.container.dispose();
      this.container = undefined;
    }
  }
}

export { Lifetime, type LifetimeType };
