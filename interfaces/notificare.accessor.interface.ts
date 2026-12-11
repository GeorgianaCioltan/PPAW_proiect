import { Notificare } from '@prisma/client';

export interface INotificareAccessor {
  getAll(): Promise<Notificare[]>;
  getById(id: number): Promise<Notificare | null>;
  count(): Promise<number>;
  addNotificare(titlu: string, mesaj: string): Promise<Notificare>;
  hardDelete(id: number): Promise<Notificare | null>;
}
