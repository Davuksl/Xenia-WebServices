import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { App } from 'supertest/types';

let server: MongoMemoryServer;
let app: INestApplication<App>;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  process.env.MONGO_URI = server.getUri();

  const { XeniaModule } = await import('src/xenia.module');

  const moduleRef = await Test.createTestingModule({
    imports: [XeniaModule],
  }).compile();

  app = moduleRef.createNestApplication({ rawBody: true, logger: false });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  await app.init();
}, 120_000);

afterAll(async () => {
  await app?.close();
  await server?.stop();
});

describe('App (e2e)', () => {
  it('serves offers for known titles and an empty catalog otherwise', async () => {
    const api = request(app.getHttpServer());
    const offers = await api.get('/v1/title/4b5607d5/offers').expect(200);
    expect(offers.body[0].offer_id).toBe('4B5607D580000001');
    await api.get('/v1/title/00000000/offers').expect(200, []);
  });

  it('starts and serves the API', async () => {
    await request(app.getHttpServer())
      .get('/v1/title/4D5307E6/sessions/8000000000000001')
      .expect(404);
  });
});

it('renews only live host sessions and preserves Steam IDs and members', async () => {
  const api = request(app.getHttpServer());
  const host = {
    xuid: '0009000000000001',
    steamId: '76561198000000001',
    hostAddress: '192.0.2.1',
    macAddress: '002212345678',
  };
  const id = 'ae00000000000002';
  const base = '/v1/title/584111F7/sessions';
  const url = base + '/' + id;
  await api
    .post('/v1/players')
    .send({ ...host, machineId: '0000000000000001', gamertag: 'Host' })
    .expect(201);
  const player = await api
    .post('/v1/players/find')
    .send({ hostAddress: host.hostAddress });
  expect(player.body.steamId).toBe(host.steamId);
  await api
    .post(base)
    .set('X-Xenia-Heartbeat', '15')
    .set('X-Xenia-Lobby-Key', 'a'.repeat(64))
    .send({
      ...host,
      sessionId: id,
      title: 'Minecraft',
      mediaId: '12345678',
      version: '1.0',
      flags: 43,
      publicSlotsCount: 8,
      privateSlotsCount: 0,
      port: 36000,
    })
    .expect(201);
  expect((await api.get(url).expect(200)).body.steamId).toBe(host.steamId);
  const { getConnectionToken } = await import('@nestjs/mongoose');
  const db = app.get(getConnectionToken()).collection('sessions');
  const players = { [host.xuid]: false, '0009000000000002': true };
  const before = new Date(Date.now() - 25 * 60_000);
  await db.updateOne({ id }, { $set: { players, updatedAt: before } });
  const heartbeat = (xuid: string) =>
    api.post(url + '/heartbeat').send({ xuid });
  await heartbeat('0009000000000002').expect(403);
  expect((await db.findOne({ id })).updatedAt).toEqual(before);
  await heartbeat(host.xuid).expect(201);
  const renewed = await db.findOne({ id });
  expect(renewed.updatedAt.getTime()).toBeGreaterThan(before.getTime());
  expect(renewed.players).toEqual(players);
  const { ISessionRepositorySymbol } =
    await import('src/domain/repositories/ISessionRepository');
  const { default: TitleId } = await import('src/domain/value-objects/TitleId');
  const { default: SessionId } =
    await import('src/domain/value-objects/SessionId');
  const repository = app.get(ISessionRepositorySymbol);
  const snapshot = await repository.findSession(
    new TitleId('584111F7'),
    new SessionId(id),
  );
  await db.updateOne({ id }, { $set: { 'players.0009000000000003': false } });
  expect(await repository.touch(snapshot)).toBe(true);
  expect((await db.findOne({ id })).players['0009000000000003']).toBe(false);
  expect(renewed.shortLease).toBe(true);
  expect(renewed.hostSeenAt.getTime()).toBeGreaterThan(before.getTime());
  await db.updateOne({ id }, { $set: {
    hostSeenAt: new Date(Date.now() - 65_000),
    advertised: true, context: { '1': 1 }, properties: [Buffer.alloc(20).toString('base64')],
  } });
  expect((await api.get(base + '/search').expect(200)).body).toEqual([]);
  await heartbeat(host.xuid).expect(201);
  expect((await api.get(base + '/search').expect(200)).body).toHaveLength(1);
  await db.updateOne({ id }, { $set: { properties: [], context: {} } });
  const migrate = () => api.post(url + '/migrate')
    .set('X-Xenia-Lobby-Key', 'c'.repeat(64))
    .send({ ...host, xuid: '0009000000000002', steamId: '76561198000000002', port: 36000 });
  await migrate().expect(409);
  expect((await db.findOne({ id })).deleted).toBe(false);
  await heartbeat(host.xuid).expect(201);
  expect(snapshot.ownerHash).toBeTruthy();
  expect((await api.get(url)).body.ownerHash).toBeUndefined();
  await api.delete(url).expect(403);
  await api.delete(url).set('X-Xenia-Lobby-Key', 'b'.repeat(64)).expect(403);
  await api.delete(url).set('X-Xenia-Lobby-Key', 'a'.repeat(64)).expect(200);
  await repository.save(snapshot);
  expect((await db.findOne({ id })).deleted).toBe(true);
  expect(await repository.touch(snapshot)).toBe(false);
  await db.updateOne({ id }, { $set: { deleted: false, hostSeenAt: before } });
  const replacement = (await migrate().expect(201)).body;
  expect(replacement.id).not.toBe(id);
  const next = base + '/' + replacement.id;
  await api.get(next).expect(200);
  await api.post(next + '/heartbeat').send({ xuid: '0009000000000002' }).expect(201);
  await api.delete(next).set('X-Xenia-Lobby-Key', 'a'.repeat(64)).expect(403);
  await api.delete(next).set('X-Xenia-Lobby-Key', 'c'.repeat(64)).expect(200);
  await db.deleteOne({ id });
  expect(await repository.touch(snapshot)).toBe(false);
  await heartbeat(host.xuid).expect(404);
  expect(await db.findOne({ id })).toBeNull();
});
