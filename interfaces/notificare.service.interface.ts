import { Notificare } from '@prisma/client';

export interface INotificareService {
  getAll(): Promise<Notificare[]>;
  hardDelete(id: number): Promise<Notificare>;
}
