import { TurneuViewModel } from '../turneu.model';
import { TurneuApiDto, CreateTurneuDto, UpdateTurneuDto } from '../turneu.dto';

export interface ITurneuService {
  readonly instanceId: string;

  // Metode pentru MVC Controller (Nivelul de Prezentare)
  getAllViewModels(): Promise<TurneuViewModel[]>;
  getViewModelById(id: number): Promise<TurneuViewModel | null>;
  getRawById(id: number): Promise<any | null>;
  createFromMvc(data: CreateTurneuDto): Promise<any>;
  updateFromMvc(id: number, data: UpdateTurneuDto): Promise<any>;
  softDelete(id: number): Promise<any>;

  // Metode pentru API Controller (Nivelul API - folosește DTO-uri pentru securitate/filtrare)
  getAllApiDtos(): Promise<TurneuApiDto[]>;
  getApiDtoById(id: number): Promise<TurneuApiDto | null>;
  createFromApi(data: CreateTurneuDto): Promise<any>;
  updateFromApi(id: number, data: UpdateTurneuDto): Promise<any>;
}
