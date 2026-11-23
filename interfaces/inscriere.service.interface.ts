import { InscriereIndexViewModel, InscriereCreateViewModel } from '../inscriere.model';
import { CreateInscriereDto } from '../inscriere.dto';

export interface IInscriereService {
  getAllForIndex(): Promise<InscriereIndexViewModel[]>;
  getCreateViewModel(): Promise<InscriereCreateViewModel>;
  createInscriere(data: CreateInscriereDto): Promise<any>;
}
