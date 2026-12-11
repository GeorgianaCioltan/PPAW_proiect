import { Request, Response } from 'express';
import { ISponsorService } from './interfaces/sponsor.service.interface';
import { LogManager } from './infrastructure/logger.service';
import { NotFoundError } from './infrastructure/errors';
import { getValidatedId } from './infrastructure/http.middleware';

interface SponsorControllerDependencies {
  sponsorService: ISponsorService;
}

export class SponsorController {
  private sponsorService: ISponsorService;
  private readonly logger = LogManager.getCurrentClassLogger('SponsorController');

  constructor(depsOrService: SponsorControllerDependencies | ISponsorService) {
    this.sponsorService =
      (depsOrService as SponsorControllerDependencies)?.sponsorService ??
      (depsOrService as ISponsorService);
  }

  async index(_req: Request, res: Response): Promise<void> {
    this.logger.info('GET /sponsori - listare sponsori activi');
    const sponsori = await this.sponsorService.getAllActive();
    res.render('sponsori/index', { sponsori });
  }

  createGet(_req: Request, res: Response): void {
    this.logger.debug('GET /sponsori/create');
    res.render('sponsori/create');
  }

  async createPost(req: Request, res: Response): Promise<void> {
    this.logger.info('POST /sponsori/create');
    await this.sponsorService.createSponsor(req.body);
    res.redirect('/sponsori');
  }

  async deleteGet(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.debug(`GET /sponsori/delete/${id}`);
    const sponsor = await this.sponsorService.getActiveById(id);
    if (!sponsor) {
      throw new NotFoundError('Sponsor inexistent');
    }
    res.render('sponsori/delete', { sponsor });
  }

  async deletePost(req: Request, res: Response): Promise<void> {
    const id = getValidatedId(req);
    this.logger.info(`POST /sponsori/delete/${id} (soft delete)`);
    await this.sponsorService.softDelete(id);
    res.redirect('/sponsori');
  }
}
