import { Inscriere, Turneu, Utilizator } from '@prisma/client';

export type InscriereWithRelations = Inscriere & {
  Utilizator: Utilizator;
  Turneu: Turneu;
};

export interface InscriereCreateOptionsData {
  utilizatori: { Id: number; Username: string }[];
  turnee: { Id: number; NumeTurneu: string; TaxaStandardInscriere: unknown }[];
}

export interface InscriereCreateInput {
  TurneuId: number;
  UtilizatorId: number;
  TaxaStandard: number;
  TaxaFinala: number;
  StatusPlata: string;
}

export interface UtilizatorContact {
  Id: number;
  Username: string;
  Email: string;
}

export interface IInscriereAccessor {
  getAll(): Promise<InscriereWithRelations[]>;
  getCreateOptions(): Promise<InscriereCreateOptionsData>;
  utilizatorExists(utilizatorId: number): Promise<boolean>;
  getUtilizatorById?(utilizatorId: number): Promise<UtilizatorContact | null>;
  addEntity(data: InscriereCreateInput): Promise<Inscriere>;
}
