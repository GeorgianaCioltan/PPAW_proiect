// Modelul diferit returnat de API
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
    }
}