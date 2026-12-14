// ==========================================
// DTO (Data Transfer Object) - Înscrieri
// ==========================================

export interface CreateInscriereDto {
  TurneuId: number | string;
  UtilizatorId: number | string;
  SimulareEroare?: boolean | string;
}

export class InscriereApiDto {
  id_inscriere: number;
  id_turneu: number;
  id_utilizator: number;
  taxa_finala: number;
  status_plata: string;

  constructor(
    id: number,
    turneuId: number,
    utilizatorId: number,
    taxaFinala: unknown,
    statusPlata: string
  ) {
    this.id_inscriere = id;
    this.id_turneu = turneuId;
    this.id_utilizator = utilizatorId;
    this.taxa_finala = Number(taxaFinala);
    this.status_plata = statusPlata || 'Neplatit';
  }
}
