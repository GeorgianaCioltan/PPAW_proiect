import type { ChannelModel } from 'amqplib';

export interface IRabbitMqConnectionManager {
  getConnection(): Promise<ChannelModel>;
  isConnected(): boolean;
  close(): Promise<void>;
}

export interface ICommandSender {
  sendAsync<T extends object>(queueName: string, command: T): Promise<void>;
}
