import { Sponsor } from '@prisma/client';

export interface SponsorCreateInput {
  NumeSponsor: string;
  SumaOferita: number | null;
}

export interface ISponsorAccessor {
  getAll(): Promise<Sponsor[]>;
  getById(id: number): Promise<Sponsor | null>;
  getDeleted(): Promise<Sponsor[]>;
  addEntity(data: SponsorCreateInput): Promise<Sponsor>;
  softDelete(id: number): Promise<Sponsor | null>;
  hardDelete(id: number): Promise<Sponsor | null>;
}
