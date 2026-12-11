import { Notificare, Prisma, PrismaClient } from '@prisma/client';
import { INotificareAccessor } from './interfaces/notificare.accessor.interface';

interface NotificareAccessorDependencies {
  prisma?: PrismaClient;
}

export class NotificareAccessor implements INotificareAccessor {
  private prisma: PrismaClient;

  constructor(depsOrPrisma?: NotificareAccessorDependencies | PrismaClient) {
    this.prisma =
      (depsOrPrisma as NotificareAccessorDependencies | undefined)?.prisma ??
      (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
  }

  async getAll(): Promise<Notificare[]> {
    return await this.prisma.notificare.findMany({
      orderBy: { Id: 'desc' }
    });
  }

  async getById(id: number): Promise<Notificare | null> {
    return await this.prisma.notificare.findUnique({
      where: { Id: id }
    });
  }

  async count(): Promise<number> {
    return await this.prisma.notificare.count();
  }

  async addNotificare(titlu: string, mesaj: string): Promise<Notificare> {
    return await this.prisma.notificare.create({
      data: {
        Titlu: titlu,
        Mesaj: mesaj
      }
    });
  }

  async hardDelete(id: number): Promise<Notificare | null> {
    try {
      return await this.prisma.notificare.delete({
        where: { Id: id }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }
}
