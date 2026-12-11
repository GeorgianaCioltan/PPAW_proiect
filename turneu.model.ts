export class TurneuViewModel {
  Id: number;
  NumeTurneu: string;
  TaxaStandardInscriere: number;
  Status: string;
  EstePublic: boolean;

  constructor(
    id: number,
    nume: string,
    taxa: number,
    status: string,
    estePublic: boolean = true
  ) {
    this.Id = id;
    this.NumeTurneu = nume;
    this.TaxaStandardInscriere = taxa;
    this.Status = status;
    this.EstePublic = estePublic;
  }
}
