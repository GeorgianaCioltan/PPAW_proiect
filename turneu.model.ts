export class TurneuViewModel {
  Id: number;
  NumeTurneu: string;           // Casetă text
  TaxaStandardInscriere: number; // Casetă text (număr)
  Status: string;               // Listă de selecție (Programat, Activ, Finalizat)
  EstePublic: boolean;          // CheckBox (Adăugat special pentru cerința din laborator)

  constructor(id: number, nume: string, taxa: number, status: string, estePublic: boolean = true) {
    this.Id = id;
    this.NumeTurneu = nume;
    this.TaxaStandardInscriere = taxa;
    this.Status = status;
    this.EstePublic = estePublic;
  }
}