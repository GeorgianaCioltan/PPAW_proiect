import { Prisma, PrismaClient, Turneu } from '@prisma/client';
import {
  ITurneuAccessor,
  TurneuCreateInput,
  TurneuUpdateInput
} from './interfaces/turneu.accessor.interface';

interface TurneuAccessorDependencies {
  prisma?: PrismaClient;
}

export class TurneuAccessor implements ITurneuAccessor {
  private prisma: PrismaClient;

  constructor(depsOrPrisma?: TurneuAccessorDependencies | PrismaClient) {
    this.prisma =
      (depsOrPrisma as TurneuAccessorDependencies | undefined)?.prisma ??
      (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
  }

  async getAll(): Promise<Turneu[]> {
    return await this.prisma.turneu.findMany({
      where: { IsDeleted: false },
      orderBy: { Id: 'asc' }
    });
  }

  async getById(id: number): Promise<Turneu | null> {
    return await this.prisma.turneu.findFirst({
      where: { Id: id, IsDeleted: false }
    });
  }

  async findDefaultJocId(): Promise<number | null> {
    const joc = await this.prisma.joc.findFirst({
      select: { Id: true },
      orderBy: { Id: 'asc' }
    });
    return joc?.Id ?? null;
  }

  async jocExists(jocId: number): Promise<boolean> {
    const joc = await this.prisma.joc.findUnique({
      where: { Id: jocId },
      select: { Id: true }
    });
    return joc !== null;
  }

  async addEntity(data: TurneuCreateInput): Promise<Turneu> {
    return await this.prisma.turneu.create({ data });
  }

  async createWithNotification(
    data: TurneuCreateInput,
    notification: { Titlu: string; Mesaj: string }
  ): Promise<Turneu> {
    return await this.prisma.$transaction(async (tx) => {
      const created = await tx.turneu.create({ data });
      await tx.notificare.create({
        data: {
          Titlu: notification.Titlu,
          Mesaj: notification.Mesaj
        }
      });
      return created;
    });
  }

  async updateEntity(id: number, data: TurneuUpdateInput): Promise<Turneu | null> {
    try {
      return await this.prisma.turneu.update({
        where: { Id: id, IsDeleted: false },
        data
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }

  async softDelete(id: number): Promise<Turneu | null> {
    try {
      return await this.prisma.turneu.update({
        where: { Id: id, IsDeleted: false },
        data: { IsDeleted: true }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }
}
