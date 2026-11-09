import { PrismaClient } from '@prisma/client';

export class TurneuAccessor {
  private prisma = new PrismaClient();

  // Pentru acțiunea Index
  async getAll() {
    return await this.prisma.turneu.findMany();
  }

  // Pentru acțiunea Details și Edit (GET)
  async getById(id: number) {
    return await this.prisma.turneu.findUnique({ where: { Id: id } });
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
}