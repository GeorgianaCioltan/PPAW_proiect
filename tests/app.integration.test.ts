import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../app';
import { ContainerConfigurer } from '../infrastructure/container.configurer';
import { loadEnv } from '../infrastructure/env.loader';

let server: http.Server;
let baseUrl: string;
let prisma: PrismaClient;
let previousRabbitFlag: string | undefined;
const createdTurneuIds: number[] = [];
const createdSponsorIds: number[] = [];
const createdInscriereIds: number[] = [];

describe('Integration HTTP tests (Express + DI + PostgreSQL)', () => {
  before(async () => {
    loadEnv();
    previousRabbitFlag = process.env.RABBITMQ_ENABLED;
    process.env.RABBITMQ_ENABLED = 'false';
    prisma = new PrismaClient();
    const app = createApp({ eventPubSubMode: 'inprocess' });
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (createdInscriereIds.length > 0) {
      await prisma.inscriere.deleteMany({
        where: { Id: { in: createdInscriereIds } }
      });
    }
    if (createdTurneuIds.length > 0) {
      await prisma.notificare.deleteMany({
        where: {
          OR: [
            { Mesaj: { contains: 'XSS_TEST_' } },
            { Mesaj: { contains: 'MVC_CSRF_TEST_' } },
            ...createdTurneuIds.map((id) => ({ Mesaj: { contains: `Turneul #${id} a fost modificat.` } }))
          ]
        }
      });
      await prisma.turneu.deleteMany({
        where: { Id: { in: createdTurneuIds } }
      });
    }
    if (createdSponsorIds.length > 0) {
      await prisma.sponsor.deleteMany({
        where: { Id: { in: createdSponsorIds } }
      });
    }
    if (previousRabbitFlag === undefined) {
      delete process.env.RABBITMQ_ENABLED;
    } else {
      process.env.RABBITMQ_ENABLED = previousRabbitFlag;
    }
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await ContainerConfigurer.dispose();
  });

  it('returnează 400 pentru :id invalid și 404 pentru :id inexistent', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/turnee/abc`);
    assert.equal(invalidRes.status, 400);

    const notFoundRes = await fetch(`${baseUrl}/api/turnee/999999`);
    assert.equal(notFoundRes.status, 404);
  });

  it('flux complet API: POST returnează DTO curat, XSS e escapat în HTML, soft delete blochează PUT', async () => {
    const xssPayload = 'XSS_TEST_<img src=x onerror=alert(1)>';
    const postRes = await fetch(`${baseUrl}/api/turnee`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        NumeTurneu: xssPayload,
        TaxaStandardInscriere: 45,
        Status: 'Programat',
        EstePublic: false
      })
    });
    assert.equal(postRes.status, 201);
    const postJson = (await postRes.json()) as any;
    const id = postJson.turneu.id_turneu;
    createdTurneuIds.push(id);

    assert.equal(postJson.turneu.este_public, false);
    assert.equal(postJson.turneu.IsDeleted, undefined);
    assert.equal(postJson.turneu.JocId, undefined);

    // Verifică escaparea în pagina MVC /turnee
    const htmlRes = await fetch(`${baseUrl}/turnee`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
    assert.equal(html.includes('&lt;img src=x onerror=alert(1)&gt;'), true);

    // Verifică că în /inscrieri/create apare taxa numerică și nu undefined
    const createInscriereRes = await fetch(`${baseUrl}/inscrieri/create`);
    assert.equal(createInscriereRes.status, 200);
    const createInscriereHtml = await createInscriereRes.text();
    assert.equal(createInscriereHtml.includes('(Taxa: 45 RON)'), true);

    // Soft delete
    const delRes = await fetch(`${baseUrl}/api/turnee/${id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    // Turneul șters logic nu mai apare în dropdown-ul /inscrieri/create
    const afterDelInscriereRes = await fetch(`${baseUrl}/inscrieri/create`);
    const afterDelHtml = await afterDelInscriereRes.text();
    assert.equal(afterDelHtml.includes(`value="${id}"`), false);

    // PUT pe turneu șters logic trebuie să întoarcă 404
    const putDeletedRes = await fetch(`${baseUrl}/api/turnee/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        NumeTurneu: 'Blocked Update',
        TaxaStandardInscriere: 100,
        Status: 'Programat'
      })
    });
    assert.equal(putDeletedRes.status, 404);
  });

  it('respinge POST MVC fără token CSRF (403) și acceptă POST MVC cu token CSRF valid', async () => {
    const csrfBlocked = await fetch(`${baseUrl}/turnee/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'NumeTurneu=Test&TaxaStandardInscriere=10&Status=Programat'
    });
    assert.equal(csrfBlocked.status, 403);

    const formPage = await fetch(`${baseUrl}/turnee/create`);
    assert.equal(formPage.status, 200);
    const setCookie = formPage.headers.get('set-cookie') || '';
    const cookiePair = setCookie.split(';')[0];
    const formHtml = await formPage.text();
    const match = formHtml.match(/name="_csrf" value="([a-f0-9]+)"/);
    assert.ok(match, 'Hidden CSRF input should be present');

    const postMvc = await fetch(`${baseUrl}/turnee/create`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookiePair
      },
      body: new URLSearchParams({
        _csrf: match[1],
        NumeTurneu: 'MVC_CSRF_TEST_Cup',
        TaxaStandardInscriere: '25',
        Status: 'Finalizat'
      }).toString()
    });
    assert.equal(postMvc.status, 302);

    const created = await prisma.turneu.findFirst({
      where: { NumeTurneu: 'MVC_CSRF_TEST_Cup' },
      orderBy: { Id: 'desc' }
    });
    assert.ok(created);
    createdTurneuIds.push(created.Id);
    assert.equal(created.Status, 'Finalizat');
    assert.equal(created.EstePublic, false);
  });

  it('afișează 0.00 RON pentru sponsor cu suma 0 și randează paginile principale cu 200', async () => {
    const formPage = await fetch(`${baseUrl}/sponsori/create`);
    const cookiePair = (formPage.headers.get('set-cookie') || '').split(';')[0];
    const formHtml = await formPage.text();
    const match = formHtml.match(/name="_csrf" value="([a-f0-9]+)"/);
    assert.ok(match);

    const createSponsor = await fetch(`${baseUrl}/sponsori/create`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookiePair
      },
      body: new URLSearchParams({
        _csrf: match[1],
        NumeSponsor: 'SPONSOR_ZERO_TEST',
        SumaOferita: '0'
      }).toString()
    });
    assert.equal(createSponsor.status, 302);

    const sponsor = await prisma.sponsor.findFirst({
      where: { NumeSponsor: 'SPONSOR_ZERO_TEST' },
      orderBy: { Id: 'desc' }
    });
    assert.ok(sponsor);
    createdSponsorIds.push(sponsor.Id);

    const sponsoriRes = await fetch(`${baseUrl}/sponsori`);
    const sponsoriHtml = await sponsoriRes.text();
    assert.equal(sponsoriHtml.includes('0.00 RON'), true);

    for (const route of ['/turnee', '/inscrieri', '/inscrieri/create', '/sponsori', '/notificari', '/api-dashboard', '/api/inscrieri']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });

  it('PUT /api/turnee/:id declanșează Pub/Sub (invalidează cache + generează notificare), iar POST /api/inscrieri returnează DTO curat', async () => {
    const postTurneu = await fetch(`${baseUrl}/api/turnee`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        NumeTurneu: 'PUBSUB_TEST_Cup',
        TaxaStandardInscriere: 80,
        Status: 'Programat',
        EstePublic: true
      })
    });
    assert.equal(postTurneu.status, 201);
    const createdTurneu = ((await postTurneu.json()) as any).turneu;
    const turneuId = createdTurneu.id_turneu as number;
    createdTurneuIds.push(turneuId);

    // Populează cache-ul cu GET
    const getBefore = await fetch(`${baseUrl}/api/turnee/${turneuId}`);
    assert.equal(getBefore.status, 200);

    // Actualizare -> declanșează TurneuActualizat -> invalidează cache + creează notificare
    const putRes = await fetch(`${baseUrl}/api/turnee/${turneuId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        NumeTurneu: 'PUBSUB_TEST_Cup_Updated',
        TaxaStandardInscriere: 95,
        Status: 'In Desfasurare'
      })
    });
    assert.equal(putRes.status, 200);

    const getAfter = await fetch(`${baseUrl}/api/turnee/${turneuId}`);
    const afterJson = (await getAfter.json()) as any;
    assert.equal(afterJson.nume_complet, 'Turneu: PUBSUB_TEST_Cup_Updated');
    assert.equal(afterJson.taxa_formatata, '95 RON');

    const updateNotif = await prisma.notificare.findFirst({
      where: { Mesaj: `Turneul #${turneuId} a fost modificat.` },
      orderBy: { Id: 'desc' }
    });
    assert.ok(updateNotif);

    // Test POST /api/inscrieri cu utilizatorul existent din DB
    const user = await prisma.utilizator.findFirst({ orderBy: { Id: 'asc' } });
    if (user) {
      const postInscriere = await fetch(`${baseUrl}/api/inscrieri`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ TurneuId: turneuId, UtilizatorId: user.Id })
      });
      assert.equal(postInscriere.status, 201);
      const inscJson = (await postInscriere.json()) as any;
      createdInscriereIds.push(inscJson.inscriere.id_inscriere);
      assert.equal(inscJson.inscriere.taxa_finala, 95);
    }
  });
});
