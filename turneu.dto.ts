// ==========================================
// DTO (Data Transfer Object) - Laborator 10
// ==========================================
// Rolul DTO: Izolare și Securitate (Information Hiding).
// Nu toți utilizatorii/clienții trebuie să vadă sau să poată modifica câmpuri interne 
// din baza de date (cum ar fi 'IsDeleted', 'JocId', id-uri interne sau flag-uri de sistem).
// Nivelul de Servicii (Business Layer) convertește entitatea internă Prisma în DTO,
// trimițând către client DOAR datele permise și formatate.

export class TurneuApiDto {
    id_turneu: number;
    nume_complet: string;
    taxa_formatata: string;
    status_curent: string;

    constructor(id: number, nume: string, taxa: any, status: string) {
        this.id_turneu = id;
        this.nume_complet = `Turneu: ${nume}`;
        this.taxa_formatata = `${Number(taxa)} RON`;
        this.status_curent = status || 'Necunoscut';
        // Câmpurile interne precum 'IsDeleted' sau 'JocId' NU sunt expuse clientului!
    }
}

// DTO pentru crearea unui turneu (filtrează doar câmpurile permise la introducere)
export interface CreateTurneuDto {
    NumeTurneu: string;
    TaxaStandardInscriere: number | string;
    Status?: string;
    EstePublic?: boolean | string;
    JocId?: number | string;
}

// DTO pentru actualizarea unui turneu (previne modificarea accidentală sau malițioasă a IsDeleted)
export interface UpdateTurneuDto {
    NumeTurneu: string;
    TaxaStandardInscriere: number | string;
    Status?: string;
}
