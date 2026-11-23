import { PrismaClient } from '@prisma/client';
import { IInscriereAccessor } from './interfaces/inscriere.accessor.interface';

interface InscriereAccessorDependencies {
    prisma?: PrismaClient;
}

export class InscriereAccessor implements IInscriereAccessor {
    private prisma: PrismaClient;

    constructor(depsOrPrisma?: InscriereAccessorDependencies | PrismaClient) {
        this.prisma = (depsOrPrisma as any)?.prisma ?? (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
    }

    // Aduce înscrierile cu tot cu datele din Utilizator și Turneu (JOIN)
    async getAll() {
        return await this.prisma.inscriere.findMany({
            include: {
                Utilizator: true,
                Turneu: true
            }
        });
    }

    // Aduce datele pentru dropdown-urile din formularul de Create
    async getCreateOptions() {
        const utilizatori = await this.prisma.utilizator.findMany({ select: { Id: true, Username: true }});
        const turnee = await this.prisma.turneu.findMany({ select: { Id: true, NumeTurneu: true, TaxaStandardInscriere: true }});
        return { utilizatori, turnee };
    }

    // Salvează o nouă înscriere
    async addEntity(data: any) {
        return await this.prisma.inscriere.create({ data });
    }
}
