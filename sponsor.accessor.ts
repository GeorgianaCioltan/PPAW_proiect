import { PrismaClient } from '@prisma/client';

export class SponsorAccessor {
    private prisma = new PrismaClient();

    // Exercitiul 1: Hard Delete - Aduce toti sponsorii (fara filtrare, nu exista soft delete)
    async getAll() {
        return await this.prisma.sponsor.findMany();
    }

    // Aduce un sponsor dupa Id
    async getById(id: number) {
        return await this.prisma.sponsor.findUnique({ where: { Id: id } });
    }

    // Salveaza un sponsor nou
    async addEntity(data: any) {
        return await this.prisma.sponsor.create({ data });
    }

    // Exercitiul 1: HARD DELETE - Sterge fizic inregistrarea din baza de date
    async hardDelete(id: number) {
        return await this.prisma.sponsor.delete({ where: { Id: id } });
    }
}
