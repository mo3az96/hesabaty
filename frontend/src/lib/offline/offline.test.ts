import 'fake-indexeddb/auto';

import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';

import { http } from '@/lib/api';

import { setOnline } from './connection';
import { clearOutbox, loadOutbox } from './outbox';
import { saveOrQueue } from './save';
import { correct, discard, sync } from './sync';

/** A stand-in for the server that, like the real one, saves each UUID once. */
const books = new Map<string, { id: number; version: number; amount: string }>();
type Fault = number | 'offline' | 'lost' | object;
let faults: Fault[] = [];
let requests = 0;

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { config, status, data, statusText: '', headers: {} } as AxiosResponse;
  if (status < 400) return response;
  throw new AxiosError('refused', undefined, config, undefined, response);
};

http.defaults.adapter = (config) =>
  Promise.resolve().then(() => {
    requests++;
    const fault = faults.shift();
    const body = JSON.parse(String(config.data)) as { uuid: string; amount: string };
    if (fault === 'offline') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (typeof fault === 'number') return answer(config, fault, {});
    if (typeof fault === 'object') return answer(config, 409, fault);
    const known = books.get(body.uuid);
    if (config.method === 'put') {
      books.set(body.uuid, { ...known!, version: known!.version + 1, amount: body.amount });
      return answer(config, 200, { data: books.get(body.uuid) });
    }
    if (!known) books.set(body.uuid, { id: books.size + 1, version: 1, amount: body.amount });
    // Saved, but the answer never arrived.
    if (fault === 'lost') throw new AxiosError('timeout', 'ECONNABORTED', config);
    return answer(config, known ? 200 : 201, { data: books.get(body.uuid) });
  });

const spend = (amount: string, type = 'expense') =>
  saveOrQueue({ uuid: crypto.randomUUID(), type, amount });
const amounts = () => [...books.values()].map((o) => o.amount);

beforeEach(async () => {
  vi.useRealTimers();
  await sync();
  await clearOutbox();
  books.clear();
  faults = [];
  requests = 0;
  setOnline(true);
});

/** Scenario 7. */
it('keeps what was recorded offline through a server error and loses or repeats nothing', async () => {
  faults = ['offline', 'offline'];
  expect(await spend('10')).toHaveProperty('queued');
  await sync();
  setOnline(false);
  faults = Array<Fault>(9).fill('offline');
  await spend('20');
  await spend('30');
  await sync();
  expect(books.size).toBe(0);
  expect((await loadOutbox()).map((i) => i.input.amount)).toEqual(['10', '20', '30']);

  // The first gets through but its answer is lost; the next try meets a server error.
  setOnline(true);
  faults = ['lost'];
  await sync();
  faults = [undefined as never, 500];
  await sync();
  expect(await loadOutbox()).toHaveLength(2);
  faults = [];
  await sync();
  expect(amounts()).toEqual(['10', '20', '30']);
  expect(await loadOutbox()).toHaveLength(0);
});

it('sets aside what the server refuses and carries on with the rest', async () => {
  setOnline(false);
  faults = ['offline'];
  await spend('10');
  await sync();
  faults = ['offline'];
  await spend('20');
  await sync();
  faults = [{ kind: 'negative_balance', message: 'no', warnings: ['below zero'] }];
  expect(await sync()).toMatchObject({ sent: 1, refused: 1 });
  expect(amounts()).toEqual(['20']);
  const [item] = await loadOutbox();
  expect(item).toMatchObject({ state: 'review', negative: true, problem: 'below zero' });
  // It does not go out by itself, and does not hold up new entries.
  await sync();
  expect(await spend('5')).toHaveProperty('operation');

  await correct(item!, { accept_negative: true });
  await sync();
  expect(amounts()).toEqual(['20', '5', '10']);
});

it('turns a correction into an edit when the first attempt had arrived after all', async () => {
  faults = ['lost', 'offline'];
  await spend('10');
  await sync();
  const [item] = await loadOutbox();
  await correct(item!, { input: { ...item!.input, amount: '12' }, changed: true });
  await sync();
  expect(amounts()).toEqual(['12']);
  expect(await discard(item!.uuid)).toBe(false);
});

it('waits for a sign-in instead of refusing', async () => {
  faults = [401, 401];
  expect(await spend('10')).toHaveProperty('queued');
  await sync();
  expect(await loadOutbox()).toMatchObject([{ state: 'waiting' }]);
  await sync();
  expect(amounts()).toEqual(['10']);
});

it('does not let one broken operation block the others for ever', async () => {
  faults = ['offline', 'offline'];
  await spend('10');
  await sync();
  faults = Array<Fault>(10).fill(500);
  for (let i = 0; i < 10; i++) await sync();
  expect(await loadOutbox()).toMatchObject([{ state: 'review' }]);
});

it('records on the phone only what does not need an answer', async () => {
  setOnline(false);
  faults = ['offline'];
  await expect(spend('10', 'gold_sell')).rejects.toThrow();
  expect(await loadOutbox()).toHaveLength(0);
});

it('sends once when asked twice at the same time', async () => {
  faults = ['offline', 'offline'];
  await spend('10');
  await sync();
  requests = 0;
  await Promise.all([sync(), sync()]);
  expect(requests).toBe(1);
});
