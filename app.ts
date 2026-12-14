import fs from 'fs';
import path from 'path';
import express from 'express';
import { asValue, AwilixContainer } from 'awilix';
import {
  ContainerConfigurer,
  EventPubSubMode,
  LifetimeType
} from './infrastructure/container.configurer';
import { LogManager } from './infrastructure/logger.service';
import { TurneuEventsSubscriber } from './infrastructure/events/turneu-events.subscriber';
import { ICache } from './interfaces/cache.interface';
import { IRabbitMqConnectionManager } from './interfaces/rabbitmq.interface';
import {
  createApiRateLimiter,
  csrfProtection,
  globalErrorHandler,
  notFoundHandler,
  securityHeaders,
  validateIdParam
} from './infrastructure/http.middleware';
import { TurneuController } from './turneu.controller';
import { InscriereController } from './inscriere.controller';
import { InscriereApiController } from './inscriere.api.controller';
import { TurneuApiController } from './turneu.api.controller';
import { SponsorController } from './sponsor.controller';
import { NotificareController } from './notificare.controller';

const CONTROLLER_KEYS = {
  turneu: 'turneuController',
  turneuApi: 'turneuApiController',
  inscriere: 'inscriereController',
  inscriereApi: 'inscriereApiController',
  sponsor: 'sponsorController',
  notificare: 'notificareController'
} as const;

type RequestWithScope = express.Request & { scope?: AwilixContainer };

export interface AppOptions {
  serviceLifetime?: LifetimeType;
  eventPubSubMode?: EventPubSubMode;
}

function resolveViewsDirectory(): string {
  const localViews = path.join(__dirname, 'views');
  if (fs.existsSync(localViews)) {
    return localViews;
  }
  return path.resolve(__dirname, '..', 'views');
}

export function createApp(lifetimeOrOptions?: LifetimeType | AppOptions): express.Express {
  const app = express();
  const options: AppOptions =
    typeof lifetimeOrOptions === 'object' && lifetimeOrOptions !== null
      ? lifetimeOrOptions
      : { serviceLifetime: lifetimeOrOptions };

  const container = ContainerConfigurer.configureContainer(options.serviceLifetime, {
    eventPubSubMode: options.eventPubSubMode
  });

  app.set('view engine', 'ejs');
  app.set('views', resolveViewsDirectory());

  // Middleware de securitate și parsare
  app.use(securityHeaders);
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(csrfProtection);
  app.use('/api', createApiRateLimiter(120, 60_000));

  // Per-request scope middleware (pentru Lifetime.SCOPED & ConsumerService)
  app.use((req, _res, next) => {
    const scope = container.createScope();
    scope.register({ diScope: asValue(scope) });
    (req as RequestWithScope).scope = scope;
    next();
  });

  function resolveController<T>(req: express.Request, name: string): T {
    const scope = (req as RequestWithScope).scope ?? container;
    return scope.resolve(name) as T;
  }

  // Validare centralizată pentru parametrul `:id` pe toate rutele
  app.param('id', validateIdParam);

  // ==========================================
  // RUTE API (Laboratorul 7, 9, 10, 13)
  // ==========================================
  app.get('/api/turnee', (req, res) =>
    resolveController<TurneuApiController>(req, CONTROLLER_KEYS.turneuApi).getAll(req, res)
  );
  app.get('/api/turnee/:id', (req, res) =>
    resolveController<TurneuApiController>(req, CONTROLLER_KEYS.turneuApi).getById(req, res)
  );
  app.post('/api/turnee', (req, res) =>
    resolveController<TurneuApiController>(req, CONTROLLER_KEYS.turneuApi).create(req, res)
  );
  app.put('/api/turnee/:id', (req, res) =>
    resolveController<TurneuApiController>(req, CONTROLLER_KEYS.turneuApi).update(req, res)
  );
  app.delete('/api/turnee/:id', (req, res) =>
    resolveController<TurneuApiController>(req, CONTROLLER_KEYS.turneuApi).softDelete(req, res)
  );

  app.get('/api/inscrieri', (req, res) =>
    resolveController<InscriereApiController>(req, CONTROLLER_KEYS.inscriereApi).getAll(req, res)
  );
  app.post('/api/inscrieri', (req, res) =>
    resolveController<InscriereApiController>(req, CONTROLLER_KEYS.inscriereApi).create(req, res)
  );

  // ==========================================
  // RUTE MVC (Laboratoarele 5, 6, 9)
  // ==========================================
  app.get('/turnee', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).index(req, res)
  );
  app.get('/turnee/create', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).createGet(req, res)
  );
  app.post('/turnee/create', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).createPost(req, res)
  );
  app.get('/turnee/edit/:id', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).editGet(req, res)
  );
  app.post('/turnee/edit/:id', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).editPost(req, res)
  );
  app.get('/turnee/details/:id', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).details(req, res)
  );
  app.get('/turnee/delete/:id', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).deleteGet(req, res)
  );
  app.post('/turnee/delete/:id', (req, res) =>
    resolveController<TurneuController>(req, CONTROLLER_KEYS.turneu).deletePost(req, res)
  );

  app.get('/inscrieri', (req, res) =>
    resolveController<InscriereController>(req, CONTROLLER_KEYS.inscriere).index(req, res)
  );
  app.get('/inscrieri/create', (req, res) =>
    resolveController<InscriereController>(req, CONTROLLER_KEYS.inscriere).createGet(req, res)
  );
  app.post('/inscrieri/create', (req, res) =>
    resolveController<InscriereController>(req, CONTROLLER_KEYS.inscriere).createPost(req, res)
  );

  app.get('/sponsori', (req, res) =>
    resolveController<SponsorController>(req, CONTROLLER_KEYS.sponsor).index(req, res)
  );
  app.get('/sponsori/create', (req, res) =>
    resolveController<SponsorController>(req, CONTROLLER_KEYS.sponsor).createGet(req, res)
  );
  app.post('/sponsori/create', (req, res) =>
    resolveController<SponsorController>(req, CONTROLLER_KEYS.sponsor).createPost(req, res)
  );
  app.get('/sponsori/delete/:id', (req, res) =>
    resolveController<SponsorController>(req, CONTROLLER_KEYS.sponsor).deleteGet(req, res)
  );
  app.post('/sponsori/delete/:id', (req, res) =>
    resolveController<SponsorController>(req, CONTROLLER_KEYS.sponsor).deletePost(req, res)
  );

  app.get('/notificari', (req, res) =>
    resolveController<NotificareController>(req, CONTROLLER_KEYS.notificare).index(req, res)
  );
  app.post('/notificari/delete/:id', (req, res) =>
    resolveController<NotificareController>(req, CONTROLLER_KEYS.notificare).deletePost(req, res)
  );

  app.get('/', (_req, res) => res.redirect('/turnee'));
  app.get('/api-dashboard', (_req, res) => res.render('api-dashboard'));

  // Handler 404 & middleware global de erori
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

function resolvePortFromArgsOrEnv(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    } else if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return Number(process.env.PORT) || 3000;
}

async function startServer(): Promise<void> {
  const logger = LogManager.getCurrentClassLogger('App');
  const app = createApp();
  const PORT = resolvePortFromArgsOrEnv();

  if (process.env.EVENT_PUBSUB_MODE !== 'inprocess') {
    const container = ContainerConfigurer.getContainer();
    await TurneuEventsSubscriber.startAsync(
      container.resolve<IRabbitMqConnectionManager>('rabbitMqManager'),
      container.resolve<ICache>('cacheManager'),
      String(PORT)
    );
  }

  const server = app.listen(PORT, () => {
    logger.info(`Server pornit pe portul ${PORT}`);
    console.log(`Server pornit pe portul ${PORT}`);
    console.log(`-> Turnee MVC: http://localhost:${PORT}/turnee`);
    console.log(`-> Subscripții MVC: http://localhost:${PORT}/inscrieri`);
    console.log(`-> Sponsori MVC: http://localhost:${PORT}/sponsori`);
    console.log(`-> Notificări MVC: http://localhost:${PORT}/notificari`);
    console.log(`-> API Dashboard: http://localhost:${PORT}/api-dashboard`);
    console.log(`-> REST API Turnee: http://localhost:${PORT}/api/turnee`);
    console.log(`-> REST API Înscrieri: http://localhost:${PORT}/api/inscrieri`);
  });

  const shutdown = (signal: string) => {
    logger.info(`Oprire server (${signal})...`);
    server.close(async () => {
      await ContainerConfigurer.dispose();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (require.main === module) {
  void startServer();
}
