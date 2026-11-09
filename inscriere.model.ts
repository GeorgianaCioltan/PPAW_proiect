// Modelul pentru afișarea în tabel (Index) - conține câmpuri din tabele diferite (Utilizator și Turneu)
export class InscriereIndexViewModel {
    Id: number;
    Username: string;       // Din tabelul Utilizator
    NumeTurneu: string;     // Din tabelul Turneu
    TaxaFinala: number;
    StatusPlata: string;

    constructor(id: number, username: string, numeTurneu: string, taxa: number, status: string) {
        this.Id = id;
        this.Username = username;
        this.NumeTurneu = numeTurneu;
        this.TaxaFinala = taxa;
        this.StatusPlata = status;
    }
}

// Modelul special pentru pagina de Create cerut de profă (nu este identic cu cel din baza de date)
// Conține listele necesare pentru a popula drop-down-urile (Select-urile) din formular
export class InscriereCreateViewModel {
    UtilizatoriDisponibili: { Id: number, Username: string }[];
    TurneeDisponibile: { Id: number, NumeTurneu: string, Taxa: number }[];

    constructor(utilizatori: any[], turnee: any[]) {
        this.UtilizatoriDisponibili = utilizatori;
        this.TurneeDisponibile = turnee;
    }
}