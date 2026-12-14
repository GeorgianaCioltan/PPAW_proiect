import { TurneuActualizat } from '../../../shared/messages/turneu-actualizat.event';
import { ICache } from '../../../interfaces/cache.interface';
import { IConsumer } from '../../../interfaces/events.interface';
import { INotificareAccessor } from '../../../interfaces/notificare.accessor.interface';
import { LogManager } from '../../logger.service';

interface TurneuNotificareConsumerDependencies {
  notificareAccessor: INotificareAccessor;
  cacheManager: ICache;
}

/**
 * Consumator cu responsabilitate unică (Exercițiul 1):
 * înregistrează o notificare în panoul de notificări la actualizarea unui turneu.
 */
export class TurneuNotificareConsumer implements IConsumer<TurneuActualizat> {
  public readonly ExecutionPriority = 3;
  private readonly notificareAccessor: INotificareAccessor;
  private readonly cacheManager: ICache;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuNotificareConsumer');

  constructor(
    depsOrAccessor: TurneuNotificareConsumerDependencies | INotificareAccessor,
    cacheManager?: ICache
  ) {
    this.notificareAccessor =
      (depsOrAccessor as TurneuNotificareConsumerDependencies)?.notificareAccessor ??
      (depsOrAccessor as INotificareAccessor);
    this.cacheManager =
      (depsOrAccessor as TurneuNotificareConsumerDependencies)?.cacheManager ??
      cacheManager!;
  }

  public async handleEvent(eventMessage: TurneuActualizat): Promise<void> {
    await this.notificareAccessor.addNotificare(
      'Turneu Actualizat',
      `Turneul #${eventMessage.TurneuId} a fost modificat.`
    );
    this.cacheManager.removeByPattern('notificari_');
    this.logger.info(
      `Notificare de actualizare generată pentru TurneuId=${eventMessage.TurneuId}`
    );
  }
}
