export interface TrimiteEmailConfirmareInscrierePayload {
  InscriereId: number;
  TurneuId: number;
  NumeTurneu: string;
  Username: string;
  Email: string;
  TaxaFinala: number;
  SimulareEroare?: boolean;
}

/**
 * Comandă (imperativ): solicită procesarea asincronă a emailului de confirmare
 * pentru o înscriere salvată, într-un proces Worker separat prin RabbitMQ.
 */
export class TrimiteEmailConfirmareInscriere {
  public readonly InscriereId: number;
  public readonly TurneuId: number;
  public readonly NumeTurneu: string;
  public readonly Username: string;
  public readonly Email: string;
  public readonly TaxaFinala: number;
  public readonly SimulareEroare: boolean;

  constructor(payload: TrimiteEmailConfirmareInscrierePayload) {
    this.InscriereId = payload.InscriereId;
    this.TurneuId = payload.TurneuId;
    this.NumeTurneu = payload.NumeTurneu;
    this.Username = payload.Username;
    this.Email = payload.Email;
    this.TaxaFinala = payload.TaxaFinala;
    this.SimulareEroare = Boolean(payload.SimulareEroare);
  }
}
