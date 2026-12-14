/**
 * Eveniment de domeniu (trecut): semnalează faptul că un turneu a fost actualizat.
 * Conține exclusiv datele minime necesare consumatorilor (id-ul entității).
 */
export class TurneuActualizat {
  public readonly TurneuId: number;

  constructor(turneuId: number) {
    this.TurneuId = turneuId;
  }
}
