import { PrismaClient } from '@prisma/client';
import { ISponsorAccessor } from './interfaces/sponsor.accessor.interface';

interface SponsorAccessorDependencies {
    prisma?: PrismaClient;
}

export class SponsorAccessor implements ISponsorAccessor {
    private prisma: PrismaClient;

    constructor(depsOrPrisma?: SponsorAccessorDependencies | PrismaClient) {
        this.prisma = (depsOrPrisma as any)?.prisma ?? (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
    }

    // Exercitiul 2: Soft Delete - returneaza DOAR sponsorii activi (IsDeleted = false)
    async getAll() {
        return await this.prisma.sponsor.findMany({
            where: { IsDeleted: false }
        });
    }

    // Aduce un sponsor dupa Id (doar daca nu e sters logic)
    async getById(id: number) {
        return await this.prisma.sponsor.findFirst({
            where: { Id: id, IsDeleted: false }
        });
    }

    // Panou notificari: returneaza sponsorii stersi logic (IsDeleted = true)
    async getDeleted() {
        return await this.prisma.sponsor.findMany({
            where: { IsDeleted: true }
        });
    }

    // Salveaza un sponsor nou
    async addEntity(data: any) {
        return await this.prisma.sponsor.create({ data });
    }

    // Exercitiul 2: SOFT DELETE - marcheaza sponsorul ca sters (IsDeleted = true), pastreaza istoricul
    async softDelete(id: number) {
        return await this.prisma.sponsor.update({
            where: { Id: id },
            data: { IsDeleted: true }
        });
    }

    // HARD DELETE - sterge fizic din DB (disponibil DOAR din panoul de notificari)
    async hardDelete(id: number) {
        return await this.prisma.sponsor.delete({ where: { Id: id } });
    }
}
