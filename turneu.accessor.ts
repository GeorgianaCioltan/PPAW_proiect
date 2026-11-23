import { PrismaClient } from '@prisma/client';
import { ITurneuAccessor } from './interfaces/turneu.accessor.interface';

interface TurneuAccessorDependencies {
  prisma?: PrismaClient;
}

export class TurneuAccessor implements ITurneuAccessor {
  private prisma: PrismaClient;

  constructor(depsOrPrisma?: TurneuAccessorDependencies | PrismaClient) {
    this.prisma = (depsOrPrisma as any)?.prisma ?? (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
  }

  // Exercitiul 2: Soft Delete - getAll returneaza DOAR turneele neststerse (IsDeleted = false)
  async getAll() {
    return await this.prisma.turneu.findMany({
      where: { IsDeleted: false }
    });
  }

  // Exercitiul 2: Soft Delete - getById returneaza turneu doar daca NU este sters logic
  async getById(id: number) {
    return await this.prisma.turneu.findFirst({ 
      where: { Id: id, IsDeleted: false } 
    });
  }

  // Pentru acțiunea Create (POST) - AddEntity
  async addEntity(data: any) {
    return await this.prisma.turneu.create({ data });
  }

  // Pentru acțiunea Edit (POST) - UpdateEntity
  async updateEntity(id: number, data: any) {
    return await this.prisma.turneu.update({ 
      where: { Id: id }, 
      data 
    });
  }

  // Exercitiul 2: SOFT DELETE - Marcheaza turneu ca sters (IsDeleted = true), nu il sterge fizic
  async softDelete(id: number) {
    return await this.prisma.turneu.update({
      where: { Id: id },
      data: { IsDeleted: true }
    });
  }
}
