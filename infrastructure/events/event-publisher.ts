import {
  EventConstructor,
  IConsumerService,
  IEventPublisher
} from '../../interfaces/events.interface';
import { ILogger } from '../../interfaces/logger.interface';
import { LogManager } from '../logger.service';

interface EventPublisherDependencies {
  consumerService: IConsumerService;
  logger?: ILogger;
}

/**
 * Publisher in-process pentru evenimente de domeniu.
 * Execută consumatorii în ordinea `ExecutionPriority` și izolează erorile fiecărui consumator.
 */
export class EventPublisher implements IEventPublisher {
  private readonly consumerService: IConsumerService;
  private readonly logger: ILogger;

  constructor(
    depsOrService: EventPublisherDependencies | IConsumerService,
    logger?: ILogger
  ) {
    const maybeDeps = depsOrService as EventPublisherDependencies;
    this.consumerService = maybeDeps?.consumerService ?? (depsOrService as IConsumerService);

    let resolvedLogger: ILogger | undefined;
    try {
      resolvedLogger = maybeDeps?.logger;
    } catch {
      // Fallback dacă logger-ul nu este înregistrat explicit în container
    }
    this.logger = resolvedLogger ?? logger ?? LogManager.getCurrentClassLogger('EventPublisher');
  }

  public async publish<T extends object>(eventMessage: T): Promise<void> {
    const eventType = eventMessage.constructor as EventConstructor<T>;
    const consumers = this.consumerService.getConsumers<T>(eventType);

    this.logger.debug(
      `Publicare eveniment ${eventType.name} către ${consumers.length} consumator(i)`
    );

    for (const consumer of consumers) {
      try {
        await consumer.handleEvent(eventMessage);
      } catch (error) {
        this.logger.error(
          error,
          `Eroare în consumatorul "${consumer.constructor.name}" (ExecutionPriority=${consumer.ExecutionPriority}) la procesarea evenimentului ${eventType.name}`
        );
      }
    }
  }
}
