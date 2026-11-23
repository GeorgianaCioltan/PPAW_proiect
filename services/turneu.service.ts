import { ITurneuService } from '../interfaces/turneu.service.interface';
import { ITurneuAccessor } from '../interfaces/turneu.accessor.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { TurneuViewModel } from '../turneu.model';
import { TurneuApiDto, CreateTurneuDto, UpdateTurneuDto } from '../turneu.dto';

interface TurneuServiceDependencies {
  turneuAccessor: ITurneuAccessor;
  notificareAccessor: INotificareAccessor;
}

export class TurneuService implements ITurneuService {
  private turneuAccessor: ITurneuAccessor;
  private notificareAccessor: INotificareAccessor;
  public readonly instanceId: string;

  constructor(
    depsOrAccessor: TurneuServiceDependencies | ITurneuAccessor,
    notificareAccessor?: INotificareAccessor
  ) {
    this.turneuAccessor = (depsOrAccessor as any)?.turneuAccessor ?? (depsOrAccessor as ITurneuAccessor);
    this.notificareAccessor = (depsOrAccessor as any)?.notificareAccessor ?? notificareAccessor!;

    this.instanceId = Math.random().toString(36).substring(7);
    console.log(`[TurneuService] INSTANȚIERE NOUĂ -> instanceId: "${this.instanceId}"`);
  }

  // ==========================================
  // METODE PENTRU MVC CONTROLLER (Presentation Layer)
  // ==========================================

  async getAllViewModels(): Promise<TurneuViewModel[]> {
    console.log(`[TurneuService:${this.instanceId}] getAllViewModels apelat`);
    const turnee = await this.turneuAccessor.getAll();
    return turnee.map(t => new TurneuViewModel(
      t.Id,
      t.NumeTurneu,
      Number(t.TaxaStandardInscriere),
      t.Status || ''
    ));
  }

  async getViewModelById(id: number): Promise<TurneuViewModel | null> {
    console.log(`[TurneuService:${this.instanceId}] getViewModelById(${id}) apelat`);
    const turneu = await this.turneuAccessor.getById(id);
    if (!turneu) return null;
    return new TurneuViewModel(
      turneu.Id,
      turneu.NumeTurneu,
      Number(turneu.TaxaStandardInscriere),
      turneu.Status || ''
    );
  }

  async getRawById(id: number): Promise<any | null> {
    console.log(`[TurneuService:${this.instanceId}] getRawById(${id}) apelat`);
    return await this.turneuAccessor.getById(id);
  }

  async createFromMvc(data: CreateTurneuDto): Promise<any> {
    console.log(`[TurneuService:${this.instanceId}] createFromMvc apelat`);
    const parsedTaxa = parseFloat(data.TaxaStandardInscriere as string) || 0;
    const turneuNou = await this.turneuAccessor.addEntity({
      NumeTurneu: data.NumeTurneu,
      TaxaStandardInscriere: parsedTaxa,
      Status: data.Status,
      JocId: 1 // Hardcodat temporar pentru exemplul MVC
    });

    // Se adaugă automat o notificare când se creează un turneu nou
    if (this.notificareAccessor) {
      await this.notificareAccessor.addNotificare(
        'Turneu Nou Adăugat',
        `Turneul "${data.NumeTurneu}" a fost programat cu succes (Taxă: ${parsedTaxa} RON, Status: ${data.Status || 'Programat'}).`
      );
    }

    return turneuNou;
  }

  async updateFromMvc(id: number, data: UpdateTurneuDto): Promise<any> {
    console.log(`[TurneuService:${this.instanceId}] updateFromMvc(${id}) apelat`);
    return await this.turneuAccessor.updateEntity(id, {
      NumeTurneu: data.NumeTurneu,
      TaxaStandardInscriere: parseFloat(data.TaxaStandardInscriere as string) || 0,
      Status: data.Status
    });
  }

  async softDelete(id: number): Promise<any> {
    console.log(`[TurneuService:${this.instanceId}] softDelete(${id}) apelat`);
    const existent = await this.turneuAccessor.getById(id);
    if (!existent) {
      throw new Error('Turneul nu a fost găsit sau este deja șters');
    }
    return await this.turneuAccessor.softDelete(id);
  }

  // ==========================================
  // METODE PENTRU API CONTROLLER (Folosind DTO-uri pentru securitate/filtrare)
  // ==========================================

  /**
   * Rol DTO: Returnează doar câmpurile destinate consumatorului API extern,
   * ascunzând câmpurile interne precum 'IsDeleted' sau 'JocId'.
   */
  async getAllApiDtos(): Promise<TurneuApiDto[]> {
    console.log(`[TurneuService:${this.instanceId}] getAllApiDtos apelat (mapare în DTO)`);
    const turnee = await this.turneuAccessor.getAll();
    return turnee.map(t => new TurneuApiDto(
      t.Id,
      t.NumeTurneu,
      t.TaxaStandardInscriere,
      t.Status || ''
    ));
  }

  async getApiDtoById(id: number): Promise<TurneuApiDto | null> {
    console.log(`[TurneuService:${this.instanceId}] getApiDtoById(${id}) apelat`);
    const turneu = await this.turneuAccessor.getById(id);
    if (!turneu) return null;
    return new TurneuApiDto(
      turneu.Id,
      turneu.NumeTurneu,
      turneu.TaxaStandardInscriere,
      turneu.Status || ''
    );
  }

  async createFromApi(data: CreateTurneuDto): Promise<any> {
    console.log(`[TurneuService:${this.instanceId}] createFromApi apelat`);
    const parsedTaxa = parseFloat(data.TaxaStandardInscriere as string) || 0;
    const turneuNou = await this.turneuAccessor.addEntity({
      NumeTurneu: data.NumeTurneu,
      TaxaStandardInscriere: parsedTaxa,
      Status: data.Status,
      JocId: data.JocId ? parseInt(data.JocId as string) : 1
    });

    if (this.notificareAccessor) {
      await this.notificareAccessor.addNotificare(
        'Turneu Nou Adăugat (API)',
        `Turneul "${data.NumeTurneu}" a fost creat prin API (Taxă: ${parsedTaxa} RON).`
      );
    }

    return turneuNou;
  }

  async updateFromApi(id: number, data: UpdateTurneuDto): Promise<any> {
    console.log(`[TurneuService:${this.instanceId}] updateFromApi(${id}) apelat`);
    return await this.turneuAccessor.updateEntity(id, {
      NumeTurneu: data.NumeTurneu,
      TaxaStandardInscriere: parseFloat(data.TaxaStandardInscriere as string) || 0,
      Status: data.Status
    });
  }
}
