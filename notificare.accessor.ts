import { PrismaClient } from '@prisma/client';
import { INotificareAccessor } from './interfaces/notificare.accessor.interface';

interface NotificareAccessorDependencies {
    prisma?: PrismaClient;
}

export class NotificareAccessor implements INotificareAccessor {
    private prisma: PrismaClient;

    constructor(depsOrPrisma?: NotificareAccessorDependencies | PrismaClient) {
        this.prisma = (depsOrPrisma as any)?.prisma ?? (depsOrPrisma instanceof PrismaClient ? depsOrPrisma : new PrismaClient());
    }

    // Aduce toate notificările ordonate descrescător după dată
    async getAll() {
        return await this.prisma.notificare.findMany({
            orderBy: { Id: 'desc' }
        });
    }

    // Număr notificări active
    async count() {
        return await this.prisma.notificare.count();
    }

    // Salvează o notificare nouă (apelat când se adaugă un turneu)
    async addNotificare(titlu: string, mesaj: string) {
        return await this.prisma.notificare.create({
            data: {
                Titlu: titlu,
                Mesaj: mesaj
            }
        });
    }

    // Exercițiul 1: HARD DELETE - Ștergere fizică a notificării din baza de date
    async hardDelete(id: number) {
        return await this.prisma.notificare.delete({
            where: { Id: id }
        });
    }
}
