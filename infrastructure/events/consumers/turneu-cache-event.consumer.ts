import { TurneuActualizat } from '../../../shared/messages/turneu-actualizat.event';
import { ICache } from '../../../interfaces/cache.interface';
import { IConsumer } from '../../../interfaces/events.interface';
import { invalidateTurneuCacheKeys } from '../../cache.helper';
import { LogManager } from '../../logger.service';

interface TurneuCacheEventConsumerDependencies {
  cacheManager: ICache;
}

/**
 * Consumator in-process (Exercițiul 1): invalidează cheile locale din MemoryCache
 * atunci când un turneu este actualizat.
 * În Exercițiul 3 este înlocuit cu TurneuUpdatedForwarder + TurneuEventsSubscriber (RabbitMQ fanout).
 */
export class TurneuCacheEventConsumer implements IConsumer<TurneuActualizat> {
  public readonly ExecutionPriority = 1;
  private readonly cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuCacheEventConsumer');

  constructor(depsOrCache: TurneuCacheEventConsumerDependencies | ICache) {
    this.cacheManager =
      (depsOrCache as TurneuCacheEventConsumerDependencies)?.cacheManager ??
      (depsOrCache as ICache);
  }

  public handleEvent(eventMessage: TurneuActualizat): void {
    invalidateTurneuCacheKeys(this.cacheManager, eventMessage.TurneuId);
    this.logger.info(
      `[InProcess] Cache invalidat pentru TurneuId=${eventMessage.TurneuId}`
    );
  }
}
