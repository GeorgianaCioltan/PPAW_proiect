import { IInscriereService } from '../interfaces/inscriere.service.interface';
import { IInscriereAccessor } from '../interfaces/inscriere.accessor.interface';
import { InscriereIndexViewModel, InscriereCreateViewModel } from '../inscriere.model';
import { CreateInscriereDto } from '../inscriere.dto';

interface InscriereServiceDependencies {
  inscriereAccessor: IInscriereAccessor;
}

export class InscriereService implements IInscriereService {
  private inscriereAccessor: IInscriereAccessor;

  constructor(depsOrAccessor: InscriereServiceDependencies | IInscriereAccessor) {
    this.inscriereAccessor = (depsOrAccessor as any)?.inscriereAccessor ?? (depsOrAccessor as IInscriereAccessor);
  }

  // 1. INDEX - Returnează datele mapate în InscriereIndexViewModel
  async getAllForIndex(): Promise<InscriereIndexViewModel[]> {
    const inscrieri = await this.inscriereAccessor.getAll();
    return inscrieri.map(i => new InscriereIndexViewModel(
      i.Id,
      i.Utilizator?.Username || `Utilizator #${i.UtilizatorId}`,
      i.Turneu?.NumeTurneu || `Turneu #${i.TurneuId}`,
      Number(i.TaxaFinala),
      i.StatusPlata || 'Neplatit'
    ));
  }

  // 2. CREATE (GET) - Pregătește datele pentru dropdown-urile formularului
  async getCreateViewModel(): Promise<InscriereCreateViewModel> {
    const options = await this.inscriereAccessor.getCreateOptions();
    return new InscriereCreateViewModel(options.utilizatori, options.turnee);
  }

  // 3. CREATE (POST) - Validare/parsare input DTO și salvare
  async createInscriere(data: CreateInscriereDto): Promise<any> {
    const parsedTurneuId = parseInt(data.TurneuId as string);
    const parsedUtilizatorId = parseInt(data.UtilizatorId as string);
    const parsedTaxa = parseFloat(data.TaxaStandard as string) || 0;

    return await this.inscriereAccessor.addEntity({
      TurneuId: parsedTurneuId,
      UtilizatorId: parsedUtilizatorId,
      TaxaStandard: parsedTaxa,
      TaxaFinala: parsedTaxa, // Fără discount momentan
      StatusPlata: 'Neplatit'
    });
  }
}
