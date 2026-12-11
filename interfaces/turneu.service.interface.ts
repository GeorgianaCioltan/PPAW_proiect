import { Turneu } from '@prisma/client';
import { TurneuViewModel } from '../turneu.model';
import { TurneuApiDto, CreateTurneuDto, UpdateTurneuDto } from '../turneu.dto';

export interface ITurneuService {
  readonly instanceId: string;

  // Metode pentru MVC Controller (Nivelul de Prezentare)
  getAllViewModels(): Promise<TurneuViewModel[]>;
  getViewModelById(id: number): Promise<TurneuViewModel | null>;
  getRawById(id: number): Promise<Turneu | null>;
  createFromMvc(data: CreateTurneuDto): Promise<Turneu>;
  updateFromMvc(id: number, data: UpdateTurneuDto): Promise<Turneu>;
  softDelete(id: number): Promise<Turneu>;

  // Metode pentru API Controller (Nivelul API - folosește DTO-uri pentru securitate/filtrare)
  getAllApiDtos(): Promise<TurneuApiDto[]>;
  getApiDtoById(id: number): Promise<TurneuApiDto | null>;
  createFromApi(data: CreateTurneuDto): Promise<TurneuApiDto>;
  updateFromApi(id: number, data: UpdateTurneuDto): Promise<TurneuApiDto>;
}
