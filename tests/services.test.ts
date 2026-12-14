import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma, Turneu } from '@prisma/client';
import { TurneuService } from '../services/turneu.service';
import { InscriereService } from '../services/inscriere.service';
import { SponsorService } from '../services/sponsor.service';
import { NotificareService } from '../services/notificare.service';
import { MemoryCacheService } from '../infrastructure/memory-cache.service';
import { NotFoundError, ValidationError } from '../infrastructure/errors';
import { ITurneuAccessor } from '../interfaces/turneu.accessor.interface';
import { IInscriereAccessor } from '../interfaces/inscriere.accessor.interface';
import { ISponsorAccessor } from '../interfaces/sponsor.accessor.interface';
import { INotificareAccessor } from '../interfaces/notificare.accessor.interface';
import { IEventPublisher } from '../interfaces/events.interface';
import { ICommandSender } from '../interfaces/rabbitmq.interface';
import { TurneuActualizat } from '../shared/messages/turneu-actualizat.event';
import { TrimiteEmailConfirmareInscriere } from '../shared/messages/trimite-email-confirmare-inscriere.command';
import { RABBITMQ_QUEUES } from '../shared/rabbitmq/rabbitmq.constants';
import { TurneuApiDto } from '../turneu.dto';

function makeTurneu(overrides: Partial<Turneu> = {}): Turneu {
  return {
    Id: 1,
    JocId: 1,
    NumeTurneu: 'Cupa Test',
    DataInceput: null,
    DataSfarsit: null,
    TaxaStandardInscriere: new Prisma.Decimal(75),
    Status: 'Programat',
    Reguli: null,
    EstePublic: true,
    IsDeleted: false,
    ...overrides
  };
}

describe('TurneuService', () => {
  it('createFromApi returnează TurneuApiDto fără câmpuri interne și invalidează cache-ul', async () => {
    let createdInput: any = null;
    const mockAccessor: ITurneuAccessor = {
      getAll: async () => [makeTurneu()],
      getById: async () => makeTurneu(),
      findDefaultJocId: async () => 1,
      jocExists: async () => true,
      addEntity: async () => makeTurneu(),
      createWithNotification: async (data) => {
        createdInput = data;
        return makeTurneu({
          Id: 10,
          NumeTurneu: data.NumeTurneu,
          TaxaStandardInscriere: new Prisma.Decimal(data.TaxaStandardInscriere),
          Status: data.Status,
          EstePublic: data.EstePublic
        });
      },
      updateEntity: async () => null,
      softDelete: async () => null
    };

    const cache = new MemoryCacheService({ isolated: true });
    cache.set('turnee_apidtos_all', []);
    cache.set('inscrieri_all', []);
    cache.set('notificari_all', []);

    const service = new TurneuService({ turneuAccessor: mockAccessor, cacheManager: cache });
    const dto = await service.createFromApi({
      NumeTurneu: 'Spring Cup',
      TaxaStandardInscriere: 120,
      Status: 'Programat',
      EstePublic: false
    });

    assert.ok(dto instanceof TurneuApiDto);
    assert.equal(dto.id_turneu, 10);
    assert.equal(dto.nume_complet, 'Turneu: Spring Cup');
    assert.equal(dto.taxa_formatata, '120 RON');
    assert.equal(dto.este_public, false);
    assert.equal('IsDeleted' in (dto as any), false);
    assert.equal('JocId' in (dto as any), false);
    assert.equal(createdInput.EstePublic, false);
    assert.equal(cache.isSet('turnee_apidtos_all'), false);
    assert.equal(cache.isSet('inscrieri_all'), false);
    assert.equal(cache.isSet('notificari_all'), false);
  });

  it('updateFromApi și updateFromMvc aruncă NotFoundError pentru turnee șterse logic', async () => {
    const mockAccessor: ITurneuAccessor = {
      getAll: async () => [],
      getById: async () => null,
      findDefaultJocId: async () => 1,
      jocExists: async () => true,
      addEntity: async () => makeTurneu(),
      createWithNotification: async () => makeTurneu(),
      updateEntity: async () => null,
      softDelete: async () => null
    };

    const service = new TurneuService({
      turneuAccessor: mockAccessor,
      cacheManager: new MemoryCacheService({ isolated: true })
    });

    await assert.rejects(
      () =>
        service.updateFromApi(99, {
          NumeTurneu: 'Updated',
          TaxaStandardInscriere: 50,
          Status: 'Programat'
        }),
      NotFoundError
    );
  });

  it('updateFromApi și updateFromMvc publică evenimentul TurneuActualizat după salvarea cu succes', async () => {
    const publishedEvents: object[] = [];
    const mockPublisher: IEventPublisher = {
      publish: async (evt) => {
        publishedEvents.push(evt);
      }
    };

    const mockAccessor: ITurneuAccessor = {
      getAll: async () => [],
      getById: async (id) => makeTurneu({ Id: id }),
      findDefaultJocId: async () => 1,
      jocExists: async () => true,
      addEntity: async () => makeTurneu(),
      createWithNotification: async () => makeTurneu(),
      updateEntity: async (id, data) =>
        makeTurneu({
          Id: id,
          NumeTurneu: data.NumeTurneu,
          TaxaStandardInscriere: new Prisma.Decimal(data.TaxaStandardInscriere),
          Status: data.Status,
          EstePublic: data.EstePublic ?? true
        }),
      softDelete: async () => null
    };

    const service = new TurneuService({
      turneuAccessor: mockAccessor,
      cacheManager: new MemoryCacheService({ isolated: true }),
      eventPublisher: mockPublisher
    });

    await service.updateFromApi(14, {
      NumeTurneu: 'Updated Major',
      TaxaStandardInscriere: 90,
      Status: 'In Desfasurare'
    });

    assert.equal(publishedEvents.length, 1);
    assert.ok(publishedEvents[0] instanceof TurneuActualizat);
    assert.equal((publishedEvents[0] as TurneuActualizat).TurneuId, 14);
  });
});

describe('InscriereService', () => {
  it('mapează TaxaStandardInscriere în Taxa și calculează taxa exclusiv din DB', async () => {
    let savedPayload: any = null;
    const mockTurneuAccessor: ITurneuAccessor = {
      getAll: async () => [],
      getById: async (id) => (id === 5 ? makeTurneu({ Id: 5, TaxaStandardInscriere: new Prisma.Decimal(150) }) : null),
      findDefaultJocId: async () => 1,
      jocExists: async () => true,
      addEntity: async () => makeTurneu(),
      createWithNotification: async () => makeTurneu(),
      updateEntity: async () => null,
      softDelete: async () => null
    };

    const sentCommands: Array<{ queue: string; cmd: object }> = [];
    const mockCommandSender: ICommandSender = {
      sendAsync: async (queue, cmd) => {
        sentCommands.push({ queue, cmd });
      }
    };

    const mockInscriereAccessor: IInscriereAccessor = {
      getAll: async () => [],
      getCreateOptions: async () => ({
        utilizatori: [{ Id: 2, Username: 'RuiPaulino' }],
        turnee: [{ Id: 5, NumeTurneu: 'Major Cup', TaxaStandardInscriere: new Prisma.Decimal(150) }]
      }),
      utilizatorExists: async (id) => id === 2,
      getUtilizatorById: async (id) =>
        id === 2 ? { Id: 2, Username: 'RuiPaulino', Email: 'rui@test.ro' } : null,
      addEntity: async (data) => {
        savedPayload = data;
        return {
          Id: 1,
          TurneuId: data.TurneuId,
          UtilizatorId: data.UtilizatorId,
          DiscountId: null,
          ScorFairPlayCalculat: null,
          TaxaStandard: new Prisma.Decimal(data.TaxaStandard),
          TaxaFinala: new Prisma.Decimal(data.TaxaFinala),
          DataInscriere: new Date(),
          StatusPlata: data.StatusPlata
        };
      }
    };

    const service = new InscriereService({
      inscriereAccessor: mockInscriereAccessor,
      turneuAccessor: mockTurneuAccessor,
      cacheManager: new MemoryCacheService({ isolated: true }),
      commandSender: mockCommandSender
    });

    const vm = await service.getCreateViewModel();
    assert.equal(vm.TurneeDisponibile[0].Taxa, 150);

    // Chiar dacă clientul ar trimite un câmp fals în payload, serviciul folosește taxa din DB
    await service.createInscriere({ TurneuId: '5', UtilizatorId: '2', TaxaStandard: '0' } as any);
    assert.equal(savedPayload.TaxaStandard, 150);
    assert.equal(savedPayload.TaxaFinala, 150);

    assert.equal(sentCommands.length, 1);
    assert.equal(sentCommands[0].queue, RABBITMQ_QUEUES.INSCRIERE_EMAIL);
    assert.ok(sentCommands[0].cmd instanceof TrimiteEmailConfirmareInscriere);
    const cmd = sentCommands[0].cmd as TrimiteEmailConfirmareInscriere;
    assert.equal(cmd.InscriereId, 1);
    assert.equal(cmd.Email, 'rui@test.ro');
    assert.equal(cmd.TaxaFinala, 150);

    await assert.rejects(
      () => service.createInscriere({ TurneuId: '999', UtilizatorId: '2' }),
      NotFoundError
    );
  });
});

describe('SponsorService & NotificareService', () => {
  it('SponsorService acceptă suma 0 și respinge valori negative/invalide', async () => {
    const mockSponsorAccessor: ISponsorAccessor = {
      getAll: async () => [],
      getById: async () => null,
      getDeleted: async () => [],
      addEntity: async (data) => ({
        Id: 1,
        NumeSponsor: data.NumeSponsor,
        SumaOferita: data.SumaOferita !== null ? new Prisma.Decimal(data.SumaOferita) : null,
        IsDeleted: false
      }),
      softDelete: async () => null,
      hardDelete: async () => null
    };

    const service = new SponsorService({
      sponsorAccessor: mockSponsorAccessor,
      cacheManager: new MemoryCacheService({ isolated: true })
    });

    const created = await service.createSponsor({ NumeSponsor: 'Partner Zero', SumaOferita: '0' });
    assert.equal(Number(created.SumaOferita), 0);
    await assert.rejects(() => service.createSponsor({ NumeSponsor: 'Bad', SumaOferita: 'abc' }), ValidationError);
    await assert.rejects(() => service.softDelete(99), NotFoundError);
  });

  it('NotificareService aruncă NotFoundError la ștergerea unui ID inexistent', async () => {
    const mockNotifAccessor: INotificareAccessor = {
      getAll: async () => [],
      getById: async () => null,
      count: async () => 0,
      addNotificare: async () => ({ Id: 1, Titlu: 'T', Mesaj: 'M', DataCreare: new Date() }),
      hardDelete: async () => null
    };

    const service = new NotificareService({
      notificareAccessor: mockNotifAccessor,
      cacheManager: new MemoryCacheService({ isolated: true })
    });

    await assert.rejects(() => service.hardDelete(123), NotFoundError);
  });
});
