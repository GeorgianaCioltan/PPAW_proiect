import { Turneu } from '@prisma/client';

export interface TurneuCreateInput {
  NumeTurneu: string;
  TaxaStandardInscriere: number;
  Status: string;
  EstePublic: boolean;
  JocId: number;
}

export interface TurneuUpdateInput {
  NumeTurneu: string;
  TaxaStandardInscriere: number;
  Status: string;
  EstePublic?: boolean;
}

export interface ITurneuAccessor {
  getAll(): Promise<Turneu[]>;
  getById(id: number): Promise<Turneu | null>;
  findDefaultJocId(): Promise<number | null>;
  jocExists(jocId: number): Promise<boolean>;
  addEntity(data: TurneuCreateInput): Promise<Turneu>;
  createWithNotification(
    data: TurneuCreateInput,
    notification: { Titlu: string; Mesaj: string }
  ): Promise<Turneu>;
  updateEntity(id: number, data: TurneuUpdateInput): Promise<Turneu | null>;
  softDelete(id: number): Promise<Turneu | null>;
}
