// ==========================================
// DTO (Data Transfer Object) - Laborator 10
// ==========================================
// Izolare și Securitate (Information Hiding):
// Câmpurile interne precum 'IsDeleted' sau 'JocId' nu sunt expuse către clienții API.

export class TurneuApiDto {
  id_turneu: number;
  nume_complet: string;
  taxa_formatata: string;
  status_curent: string;
  este_public: boolean;

  constructor(
    id: number,
    nume: string,
    taxa: unknown,
    status: string,
    estePublic: boolean = true
  ) {
    this.id_turneu = id;
    this.nume_complet = `Turneu: ${nume}`;
    this.taxa_formatata = `${Number(taxa)} RON`;
    this.status_curent = status || 'Necunoscut';
    this.este_public = estePublic;
  }
}

export interface CreateTurneuDto {
  NumeTurneu: string;
  TaxaStandardInscriere: number | string;
  Status?: string;
  EstePublic?: boolean | string;
  JocId?: number | string;
}

export interface UpdateTurneuDto {
  NumeTurneu: string;
  TaxaStandardInscriere: number | string;
  Status?: string;
  EstePublic?: boolean | string;
}
