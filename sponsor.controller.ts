import { Request, Response } from 'express';
import { ISponsorAccessor } from './interfaces/sponsor.accessor.interface';

interface SponsorControllerDependencies {
  sponsorAccessor: ISponsorAccessor;
}

export class SponsorController {
  private sponsorAccessor: ISponsorAccessor;

  constructor(depsOrAccessor: SponsorControllerDependencies | ISponsorAccessor) {
    this.sponsorAccessor = (depsOrAccessor as any)?.sponsorAccessor ?? (depsOrAccessor as ISponsorAccessor);

    this.index = this.index.bind(this);
    this.createGet = this.createGet.bind(this);
    this.createPost = this.createPost.bind(this);
    this.deleteGet = this.deleteGet.bind(this);
    this.deletePost = this.deletePost.bind(this);
  }

  // 1. INDEX - Afișează sponsorii activi (IsDeleted = false)
  async index(req: Request, res: Response) {
    const sponsori = await this.sponsorAccessor.getAll();
    res.render('sponsori/index', { sponsori });
  }

  // 2. CREATE (GET) - Afișează formularul gol
  createGet(req: Request, res: Response) {
    res.render('sponsori/create');
  }

  // 3. CREATE (POST) - Salvează datele din formular
  async createPost(req: Request, res: Response) {
    const { NumeSponsor, SumaOferita } = req.body;
    await this.sponsorAccessor.addEntity({
      NumeSponsor,
      SumaOferita: SumaOferita ? parseFloat(SumaOferita) : null
    });
    res.redirect('/sponsori');
  }

  // 4. DELETE (GET) - Pagină de confirmare soft delete
  async deleteGet(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    const sponsor = await this.sponsorAccessor.getById(id);
    if (!sponsor) return res.status(404).send('Sponsor inexistent');
    res.render('sponsori/delete', { sponsor });
  }

  // 5. DELETE (POST) - SOFT DELETE: setează IsDeleted = true, păstrând istoricul financiar
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    await this.sponsorAccessor.softDelete(id);
    res.redirect('/sponsori');
  }
}
