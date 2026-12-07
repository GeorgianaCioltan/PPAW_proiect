import { Request, Response } from 'express';
import { ITurneuService } from './interfaces/turneu.service.interface';
import { LogManager } from './infrastructure/logger.service';

interface TurneuControllerDependencies {
  turneuService: ITurneuService;
}

export class TurneuController {
  private turneuService: ITurneuService;
  private readonly logger = LogManager.getCurrentClassLogger('TurneuController');

  constructor(depsOrService: TurneuControllerDependencies | ITurneuService) {
    this.turneuService = (depsOrService as any)?.turneuService ?? (depsOrService as ITurneuService);

    // Binding metode pentru păstrarea contextului 'this'
    this.index = this.index.bind(this);
    this.details = this.details.bind(this);
    this.createGet = this.createGet.bind(this);
    this.createPost = this.createPost.bind(this);
    this.editGet = this.editGet.bind(this);
    this.editPost = this.editPost.bind(this);
    this.deleteGet = this.deleteGet.bind(this);
    this.deletePost = this.deletePost.bind(this);
  }

  // 1. INDEX - Afișează toate turneele (exclude cele cu IsDeleted = true)
  async index(req: Request, res: Response) {
    try {
      this.logger.info('GET /turnee - listare turnee');
      const turnee = await this.turneuService.getAllViewModels();
      res.render('index', { turnee });
    } catch (error) {
      this.logger.error(error, 'Error on rendering /turnee index');
      res.status(500).send('Eroare la încărcarea turneelor');
    }
  }

  // 2. DETAILS - Afișează detalii pentru un turneu
  async details(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`GET /turnee/details/${id}`);
      const turneu = await this.turneuService.getViewModelById(id);
      if (!turneu) {
        this.logger.warn(`Turneu inexistent id=${id} la /turnee/details`);
        return res.status(404).send('Turneu inexistent');
      }
      res.render('details', { turneu });
    } catch (error) {
      this.logger.error(error, `Error on getting details for turneu id=${id}`);
      res.status(500).send('Eroare la încărcarea detaliilor');
    }
  }

  // 3. CREATE (GET) - Afișează formularul gol
  createGet(req: Request, res: Response) {
    this.logger.debug('GET /turnee/create');
    res.render('create');
  }

  // 4. CREATE (POST) - Salvează datele din formular și adaugă notificare prin Service
  async createPost(req: Request, res: Response) {
    try {
      this.logger.info(`POST /turnee/create -> NumeTurneu="${req.body?.NumeTurneu}"`);
      await this.turneuService.createFromMvc(req.body);
      res.redirect('/turnee');
    } catch (error) {
      this.logger.error(error, 'Error on creating turneu via MVC');
      res.status(500).send('Eroare la crearea turneului');
    }
  }

  // 5. EDIT (GET) - Afișează formularul completat cu datele existente
  async editGet(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.debug(`GET /turnee/edit/${id}`);
      const turneu = await this.turneuService.getRawById(id);
      if (!turneu) {
        this.logger.warn(`Turneu inexistent id=${id} la /turnee/edit`);
        return res.status(404).send('Turneu inexistent');
      }
      res.render('edit', { turneu });
    } catch (error) {
      this.logger.error(error, `Error on loading edit form for turneu id=${id}`);
      res.status(500).send('Eroare la încărcarea formularului');
    }
  }

  // 6. EDIT (POST) - Salvează modificările prin Service
  async editPost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`POST /turnee/edit/${id} -> NumeTurneu="${req.body?.NumeTurneu}"`);
      await this.turneuService.updateFromMvc(id, req.body);
      res.redirect('/turnee');
    } catch (error) {
      this.logger.error(error, `Error on updating turneu id=${id} via MVC`);
      res.status(500).send('Eroare la actualizarea turneului');
    }
  }

  // 7. DELETE (GET) - Pagina de confirmare ștergere logică
  async deleteGet(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.debug(`GET /turnee/delete/${id}`);
      const turneu = await this.turneuService.getViewModelById(id);
      if (!turneu) {
        this.logger.warn(`Turneu inexistent id=${id} la /turnee/delete`);
        return res.status(404).send('Turneu inexistent');
      }
      res.render('turnee/delete', { turneu });
    } catch (error) {
      this.logger.error(error, `Error on loading delete confirmation for turneu id=${id}`);
      res.status(500).send('Eroare la încărcarea confirmării');
    }
  }

  // 8. DELETE (POST) - SOFT DELETE: Marchează IsDeleted = true prin Service
  async deletePost(req: Request, res: Response) {
    const id = parseInt(req.params.id as string);
    try {
      this.logger.info(`POST /turnee/delete/${id} (soft delete)`);
      await this.turneuService.softDelete(id);
      res.redirect('/turnee');
    } catch (error) {
      this.logger.error(error, `Error on soft deleting turneu id=${id} via MVC`);
      res.status(404).send('Turneu inexistent sau deja șters');
    }
  }
}
