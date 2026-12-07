import { createContainer, asClass, asValue, Lifetime, AwilixContainer } from 'awilix';
import { PrismaClient } from '@prisma/client';

// Accessors (Data Access Layer)
import { TurneuAccessor } from '../turneu.accessor';
import { InscriereAccessor } from '../inscriere.accesor';
import { NotificareAccessor } from '../notificare.accessor';
import { SponsorAccessor } from '../sponsor.accessor';

// Infrastructure (Cache & Logging - Laborator 11)
import { MemoryCacheService } from './memory-cache.service';
import { LogManager } from './logger.service';

// Services (Business Layer)
import { TurneuService } from '../services/turneu.service';
import { InscriereService } from '../services/inscriere.service';

// Controllers (Presentation Layer)
import { TurneuController } from '../turneu.controller';
import { InscriereController } from '../inscriere.controller';
import { TurneuApiController } from '../turneu.api.controller';
import { SponsorController } from '../sponsor.controller';
import { NotificareController } from '../notificare.controller';

/**
 * CONFIGURARE LIFETIME PENTRU SERVICII (Laboratorul 10 - Exercițiul 3)
 * 
 * Schimbați valoarea de mai jos pentru a testa cele 3 durate de viață:
 * - Lifetime.SINGLETON: O singură instanță pe toată durata de viață a aplicației (același instanceId mereu)
 * - Lifetime.SCOPED: O instanță nouă pentru fiecare cerere HTTP (același instanceId pe parcursul aceluiași request)
 * - Lifetime.TRANSIENT: O instanță nouă la fiecare rezolvare/injectare (instanceId diferit de fiecare dată)
 */
export const CURRENT_LIFETIME = Lifetime.SCOPED;

export class ContainerConfigurer {
  private static container: AwilixContainer;
  private static readonly logger = LogManager.getCurrentClassLogger('ContainerConfigurer');

  public static configureContainer(serviceLifetime: Lifetime = CURRENT_LIFETIME): AwilixContainer {
    const container = createContainer();

    this.logger.info(`Configurare DI container cu Service Lifetime = ${serviceLifetime}`);

    // ==========================================
    // 1. Prisma Client (Database Context) & MemoryCache (Lab 11)
    // Înregistrate ca Singleton
    // ==========================================
    container.register({
      prisma: asValue(new PrismaClient()),
      cacheTime: asValue(60),
      cacheManager: asClass(MemoryCacheService).singleton()
    });

    // ==========================================
    // 2. Data Access Layer (Accessors)
    // Înregistrați ca Singleton
    // ==========================================
    container.register({
      turneuAccessor: asClass(TurneuAccessor).singleton(),
      inscriereAccessor: asClass(InscriereAccessor).singleton(),
      notificareAccessor: asClass(NotificareAccessor).singleton(),
      sponsorAccessor: asClass(SponsorAccessor).singleton()
    });

    // ==========================================
    // 3. Business Layer (Services) - Subiectul Exercițiului 3
    // Durata de viață este configurabilă: SINGLETON, SCOPED, TRANSIENT
    // ==========================================
    container.register({
      turneuService: asClass(TurneuService).setLifetime(serviceLifetime),
      inscriereService: asClass(InscriereService).setLifetime(serviceLifetime)
    });

    // ==========================================
    // 4. Presentation Layer (Controllers)
    // Înregistrați ca Scoped (rezolvați per request HTTP)
    // ==========================================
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
}
export { Lifetime };
