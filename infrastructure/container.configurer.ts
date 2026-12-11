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

// Accessors (Data Access Layer)
import { TurneuAccessor } from '../turneu.accessor';
import { InscriereAccessor } from '../inscriere.accessor';
import { NotificareAccessor } from '../notificare.accessor';
import { SponsorAccessor } from '../sponsor.accessor';

// Infrastructure (Cache & Logging - Laborator 11)
import { MemoryCacheService } from './memory-cache.service';
import { LogManager } from './logger.service';

// Services (Business Layer)
import { TurneuService } from '../services/turneu.service';
import { InscriereService } from '../services/inscriere.service';
import { SponsorService } from '../services/sponsor.service';
import { NotificareService } from '../services/notificare.service';

// Controllers (Presentation Layer)
import { TurneuController } from '../turneu.controller';
import { InscriereController } from '../inscriere.controller';
import { TurneuApiController } from '../turneu.api.controller';
import { SponsorController } from '../sponsor.controller';
import { NotificareController } from '../notificare.controller';

/**
 * CONFIGURARE LIFETIME PENTRU SERVICII (Laboratorul 10 - Exercițiul 3)
 * Valori posibile: Lifetime.SINGLETON, Lifetime.SCOPED, Lifetime.TRANSIENT
 */
export const CURRENT_LIFETIME: LifetimeType = Lifetime.SCOPED;

export class ContainerConfigurer {
  private static container: AwilixContainer | undefined;
  private static prismaInstance: PrismaClient | undefined;
  private static readonly logger = LogManager.getCurrentClassLogger('ContainerConfigurer');

  public static configureContainer(serviceLifetime: LifetimeType = CURRENT_LIFETIME): AwilixContainer {
    loadEnv();

    if (this.prismaInstance) {
      void this.prismaInstance.$disconnect().catch(() => {});
    }

    const prisma = new PrismaClient();
    this.prismaInstance = prisma;

    const container = createContainer();
    this.logger.info(`Configurare DI container cu Service Lifetime = ${serviceLifetime}`);

    // 1. Infrastructure & Database Context (Singleton)
    container.register({
      prisma: asValue(prisma),
      cacheTime: asValue(60),
      cacheManager: asClass(MemoryCacheService).singleton()
    });

    // 2. Data Access Layer (Singleton)
    container.register({
      turneuAccessor: asClass(TurneuAccessor).singleton(),
      inscriereAccessor: asClass(InscriereAccessor).singleton(),
      notificareAccessor: asClass(NotificareAccessor).singleton(),
      sponsorAccessor: asClass(SponsorAccessor).singleton()
    });

    // 3. Business Layer (durată de viață configurabilă)
    container.register({
      turneuService: asClass(TurneuService).setLifetime(serviceLifetime),
      inscriereService: asClass(InscriereService).setLifetime(serviceLifetime),
      sponsorService: asClass(SponsorService).setLifetime(serviceLifetime),
      notificareService: asClass(NotificareService).setLifetime(serviceLifetime)
    });

    // 4. Presentation Layer (Scoped per cerere HTTP)
    container.register({
      turneuController: asClass(TurneuController).scoped(),
      turneuApiController: asClass(TurneuApiController).scoped(),
      inscriereController: asClass(InscriereController).scoped(),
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
