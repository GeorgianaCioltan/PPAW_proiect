import { Prisma, PrismaClient, Sponsor } from '@prisma/client';
import {
  ISponsorAccessor,
  SponsorCreateInput
} from './interfaces/sponsor.accessor.interface';

interface SponsorAccessorDependencies {
  prisma?: PrismaClient;
}

export class SponsorAccessor implements ISponsorAccessor {
  private prisma: PrismaClient;

  constructor(depsOrPrisma?: SponsorAccessorDependencies | PrismaClient) {
    this.prisma =
      (depsOrPrisma as SponsorAccessorDependencies | undefined)?.prisma ??
      (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
  }

  async getAll(): Promise<Sponsor[]> {
    return await this.prisma.sponsor.findMany({
      where: { IsDeleted: false },
      orderBy: { Id: 'asc' }
    });
  }

  async getById(id: number): Promise<Sponsor | null> {
    return await this.prisma.sponsor.findFirst({
      where: { Id: id, IsDeleted: false }
    });
  }

  async getDeleted(): Promise<Sponsor[]> {
    return await this.prisma.sponsor.findMany({
      where: { IsDeleted: true },
      orderBy: { Id: 'asc' }
    });
  }

  async addEntity(data: SponsorCreateInput): Promise<Sponsor> {
    return await this.prisma.sponsor.create({ data });
  }

  async softDelete(id: number): Promise<Sponsor | null> {
    try {
      return await this.prisma.sponsor.update({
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

  async hardDelete(id: number): Promise<Sponsor | null> {
    try {
      return await this.prisma.sponsor.delete({ where: { Id: id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return null;
      }
      throw error;
    }
  }
}
