export type EventConstructor<T extends object = object> = abstract new (...args: any[]) => T;

export interface IConsumer<T extends object> {
  readonly ExecutionPriority: number;
  handleEvent(eventMessage: T): Promise<void> | void;
}

export interface IEventPublisher {
  publish<T extends object>(eventMessage: T): Promise<void>;
}

export interface IConsumerService {
  getConsumers<T extends object>(eventType: EventConstructor<T>): IConsumer<T>[];
}

export interface IAuditService {
  log(message: string): void;
}
