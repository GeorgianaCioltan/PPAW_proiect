import { Sponsor } from '@prisma/client';

export interface CreateSponsorDto {
  NumeSponsor: string;
  SumaOferita?: number | string | null;
}

export interface ISponsorService {
  getAllActive(): Promise<Sponsor[]>;
  getActiveById(id: number): Promise<Sponsor | null>;
  createSponsor(data: CreateSponsorDto): Promise<Sponsor>;
  softDelete(id: number): Promise<Sponsor>;
}
