import { PrismaClient } from '@prisma/client';

export class UtilizatorAccessor {
  private prisma = new PrismaClient();

  // Aceasta este metoda prin care cerem bazei de date lista de utilizatori
  async getTotiUtilizatorii() {
    return await this.prisma.utilizator.findMany();
  }
}