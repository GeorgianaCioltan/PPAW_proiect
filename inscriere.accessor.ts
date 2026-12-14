import { Inscriere, PrismaClient } from '@prisma/client';
import {
  IInscriereAccessor,
  InscriereCreateInput,
  InscriereCreateOptionsData,
  InscriereWithRelations,
  UtilizatorContact
} from './interfaces/inscriere.accessor.interface';

interface InscriereAccessorDependencies {
  prisma?: PrismaClient;
}

export class InscriereAccessor implements IInscriereAccessor {
  private prisma: PrismaClient;

  constructor(depsOrPrisma?: InscriereAccessorDependencies | PrismaClient) {
    this.prisma =
      (depsOrPrisma as InscriereAccessorDependencies | undefined)?.prisma ??
      (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
  }

  async getAll(): Promise<InscriereWithRelations[]> {
    return await this.prisma.inscriere.findMany({
      include: {
        Utilizator: true,
        Turneu: true
      },
      orderBy: { Id: 'asc' }
    });
  }

  async getCreateOptions(): Promise<InscriereCreateOptionsData> {
    const utilizatori = await this.prisma.utilizator.findMany({
      select: { Id: true, Username: true },
      orderBy: { Username: 'asc' }
    });
    const turnee = await this.prisma.turneu.findMany({
      where: { IsDeleted: false },
      select: { Id: true, NumeTurneu: true, TaxaStandardInscriere: true },
      orderBy: { NumeTurneu: 'asc' }
    });
    return { utilizatori, turnee };
  }

  async utilizatorExists(utilizatorId: number): Promise<boolean> {
    const user = await this.prisma.utilizator.findUnique({
      where: { Id: utilizatorId },
      select: { Id: true }
    });
    return user !== null;
  }

  async getUtilizatorById(utilizatorId: number): Promise<UtilizatorContact | null> {
    return await this.prisma.utilizator.findUnique({
      where: { Id: utilizatorId },
      select: { Id: true, Username: true, Email: true }
    });
  }

  async addEntity(data: InscriereCreateInput): Promise<Inscriere> {
    return await this.prisma.inscriere.create({ data });
  }
}
