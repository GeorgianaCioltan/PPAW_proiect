export class InscriereIndexViewModel {
  Id: number;
  Username: string;
  NumeTurneu: string;
  TaxaFinala: number;
  StatusPlata: string;

  constructor(
    id: number,
    username: string,
    numeTurneu: string,
    taxa: number,
    status: string
  ) {
    this.Id = id;
    this.Username = username;
    this.NumeTurneu = numeTurneu;
    this.TaxaFinala = taxa;
    this.StatusPlata = status;
  }
}

export interface UtilizatorOption {
  Id: number;
  Username: string;
}

export interface TurneuOption {
  Id: number;
  NumeTurneu: string;
  Taxa: number;
}

export class InscriereCreateViewModel {
  UtilizatoriDisponibili: UtilizatorOption[];
  TurneeDisponibile: TurneuOption[];

  constructor(utilizatori: UtilizatorOption[], turnee: TurneuOption[]) {
    this.UtilizatoriDisponibili = utilizatori;
    this.TurneeDisponibile = turnee;
  }
}
