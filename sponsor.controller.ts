import { Request, Response } from 'express';
import { ISponsorAccessor } from './interfaces/sponsor.accessor.interface';
import { LogManager } from './infrastructure/logger.service';

interface SponsorControllerDependencies {
  sponsorAccessor: ISponsorAccessor;
}

export class SponsorController {
  private sponsorAccessor: ISponsorAccessor;
  private readonly logger = LogManager.getCurrentClassLogger('SponsorController');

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
    try {
      this.logger.info('GET /sponsori - listare sponsori activi');
      const sponsori = await this.sponsorAccessor.getAll();
      res.render('sponsori/index', { sponsori });
    } catch (error) {
      this.logger.error(error, 'Error on getting sponsori from db');
      res.status(500).send('Eroare la încărcarea sponsorilor');
    }
  }

  // 2. CREATE (GET) - Afișează formularul gol
  createGet(req: Request, res: Response) {
    this.logger.debug('GET /sponsori/create');
    res.render('sponsori/create');
  }

  // 3. CREATE (POST) - Salvează datele din formular
  async createPost(req: Request, res: Response) {
    const { NumeSponsor, SumaOferita } = req.body;
    try {
      this.logger.info(`POST /sponsori/create -> NumeSponsor="${NumeSponsor}"`);
      await this.sponsorAccessor.addEntity({
        NumeSponsor,
        SumaOferita: SumaOferita ? parseFloat(SumaOferita) : null
      });
      res.redirect('/sponsori');
    } catch (error) {
      this.logger.error(error, `Error on creating sponsor "${NumeSponsor}"`);
      res.status(500).send('Eroare la crearea sponsorului');
    }
  }

  // 4. DELETE (GET) - Pagină de confirmare soft delete
  async deleteGet(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.debug(`GET /sponsori/delete/${id}`);
      const sponsor = await this.sponsorAccessor.getById(id);
      if (!sponsor) {
        this.logger.warn(`Sponsor inexistent id=${id} la /sponsori/delete`);
        return res.status(404).send('Sponsor inexistent');
      }
      res.render('sponsori/delete', { sponsor });
    } catch (error) {
      this.logger.error(error, `Error on getting sponsor id=${id} for delete`);
      res.status(500).send('Eroare la încărcarea confirmării');
    }
  }

  // 5. DELETE (POST) - SOFT DELETE: setează IsDeleted = true, păstrând istoricul financiar
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`POST /sponsori/delete/${id} (soft delete)`);
      await this.sponsorAccessor.softDelete(id);
      res.redirect('/sponsori');
    } catch (error) {
      this.logger.error(error, `Error on soft deleting sponsor id=${id}`);
      res.status(500).send('Eroare la ștergerea sponsorului');
    }
  }
}
