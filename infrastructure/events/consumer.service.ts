import { AwilixContainer } from 'awilix';
import {
  EventConstructor,
  IConsumer,
  IConsumerService
} from '../../interfaces/events.interface';

export type EventConsumerRegistry = Map<EventConstructor, string[]>;

interface ConsumerServiceDependencies {
  diScope: Pick<AwilixContainer, 'resolve'>;
  eventConsumerRegistry: EventConsumerRegistry;
}

/**
 * Rezolvă din containerul IoC Awilix toți consumatorii înregistrați pentru un tip de eveniment
 * și îi ordonează crescător după `ExecutionPriority`.
 */
export class ConsumerService implements IConsumerService {
  private readonly scope: Pick<AwilixContainer, 'resolve'>;
  private readonly registry: EventConsumerRegistry;

  constructor(
    depsOrScope: ConsumerServiceDependencies | Pick<AwilixContainer, 'resolve'>,
    registry?: EventConsumerRegistry
  ) {
    if (registry) {
      this.scope = depsOrScope as Pick<AwilixContainer, 'resolve'>;
      this.registry = registry;
    } else {
      const deps = depsOrScope as ConsumerServiceDependencies;
      this.scope = deps.diScope;
      this.registry = deps.eventConsumerRegistry;
    }
  }

  public getConsumers<T extends object>(eventType: EventConstructor<T>): IConsumer<T>[] {
    const consumerKeys = this.registry.get(eventType) ?? [];
    return consumerKeys
      .map(key => this.scope.resolve<IConsumer<T>>(key))
      .sort((a, b) => a.ExecutionPriority - b.ExecutionPriority);
  }
}
