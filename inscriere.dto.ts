// ==========================================
// DTO (Data Transfer Object) - Înscrieri
// ==========================================
// Protejează câmpurile interne (DiscountId, ScorFairPlayCalculat etc.)
// și expune către client doar datele relevante.

export class InscriereApiDto {
    id_inscriere: number;
    utilizator: string;
    turneu: string;
    taxa_finala: string;
    status_plata: string;

    constructor(id: number, utilizator: string, turneu: string, taxa: number | string, status: string) {
        this.id_inscriere = id;
        this.utilizator = utilizator;
        this.turneu = turneu;
        this.taxa_finala = `${Number(taxa)} RON`;
        this.status_plata = status || 'Neplatit';
    }
}

export interface CreateInscriereDto {
    TurneuId: number | string;
    UtilizatorId: number | string;
    TaxaStandard: number | string;
}
