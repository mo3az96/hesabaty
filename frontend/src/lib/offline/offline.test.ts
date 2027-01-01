import 'fake-indexeddb/auto';

import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';

import { http } from '@/lib/api';
import type { NewLine } from '@/lib/types';

import { setOnline } from './connection';
import { change, forgetOldApp } from './db';
import { clearOutbox, loadOutbox, onPhone } from './outbox';
import { record, takeBack } from './save';
import { retry, sync } from './sync';

/** A stand-in for the server that, like the real one, saves each UUID once. */
const book = new Map<string, { amount: string; deleted: boolean }>();
type Fault = number | 'offline' | 'lost' | undefined;
let faults: Fault[] = [];
let requests: string[] = [];

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { config, status, data, statusText: '', headers: {} } as AxiosResponse;
  if (status < 400) return response;
  throw new AxiosError('refused', undefined, config, undefined, response);
};

http.defaults.adapter = (config) =>
  Promise.resolve().then(() => {
    requests.push(`${config.method} ${config.url}`);
    const fault = faults.shift();
    if (fault === 'offline') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (typeof fault === 'number') return answer(config, fault, {});
    if (config.method === 'delete') {
      book.get(config.url!.split('/').pop()!)!.deleted = true;
      return answer(config, 204, null);
    }
    const line = JSON.parse(String(config.data)) as NewLine;
    const known = book.has(line.uuid);
    if (!known) book.set(line.uuid, { amount: line.amount, deleted: false });
    // Saved, but the answer never arrived.
    if (fault === 'lost') throw new AxiosError('timeout', 'ECONNABORTED', config);
    return answer(config, known ? 200 : 201, { data: { ...line, version: 1 } });
  });

const write = async (amount: string) => {
  const uuid = crypto.randomUUID();
  await record({
    uuid,
    ledger: 'me',
    date: '2027-01-01',
    description: 'بن',
    amount,
    is_drawer: false,
    person_id: null,
  });
  return uuid;
};
const saved = () => [...book.values()].filter((l) => !l.deleted).map((l) => l.amount);

beforeEach(async () => {
  vi.useRealTimers();
  await sync();
  await clearOutbox();
  book.clear();
  faults = [];
  requests = [];
  setOnline(true);
});

it('keeps lines through a lost connection and a server error, in order, each once', async () => {
  faults = Array<Fault>(20).fill('offline');
  for (const amount of ['-10', '-20', '30']) await write(amount);
  await sync();
  expect(book.size).toBe(0);
  expect(onPhone(await loadOutbox()).map((l) => [l.amount, l.waiting])).toEqual([
    ['-10', true],
    ['-20', true],
    ['30', true],
  ]);

  // The first gets through but its answer is lost; the next try meets a server error.
  faults = ['lost'];
  await sync();
  faults = [undefined, 500];
  await sync();
  expect(await loadOutbox()).toHaveLength(2);
  faults = [];
  await sync();
  expect(saved()).toEqual(['-10', '-20', '30']);
  expect(await loadOutbox()).toHaveLength(0);
});

it('sets aside what the server refuses and carries on with the rest', async () => {
  faults = ['offline', 'offline', 'offline'];
  await write('-10');
  await write('-20');
  await sync();
  faults = [422];
  expect(await sync()).toMatchObject({ sent: 1, refused: 1 });
  expect(saved()).toEqual(['-20']);
  const [item] = await loadOutbox();
  expect(item).toMatchObject({ state: 'review', line: { amount: '-10' } });
  // It does not go out by itself, and does not hold up new lines.
  await write('-5');
  await sync();
  expect(saved()).toEqual(['-20', '-5']);

  await retry(item!);
  await sync();
  expect(saved()).toEqual(['-20', '-5', '-10']);
});

it('takes back a line wherever it is', async () => {
  // Still on the phone: it never arrives.
  faults = Array<Fault>(9).fill(401);
  let uuid = await write('-10');
  await sync();
  await takeBack(uuid);
  faults = [];
  await sync();
  expect(book.size).toBe(0);
  expect(requests.filter((request) => request.startsWith('delete'))).toEqual([]);

  // Already on the server.
  uuid = await write('-20');
  await sync();
  await takeBack(uuid);
  expect(book.get(uuid)).toMatchObject({ deleted: true });

  // Perhaps on the server: gone from the page at once, and deleted there when it can be reached.
  faults = ['lost', 'offline', 'offline'];
  uuid = await write('-30');
  await sync();
  await takeBack(uuid);
  expect(onPhone(await loadOutbox())).toEqual([]);
  faults = [];
  await sync();
  await sync();
  expect(saved()).toEqual([]);
  expect(await loadOutbox()).toHaveLength(0);
});

it('waits for a sign-in instead of refusing', async () => {
  faults = [401, 401];
  await write('-10');
  await sync();
  expect(await loadOutbox()).toMatchObject([{ state: 'waiting' }]);
  await sync();
  expect(saved()).toEqual(['-10']);
});

it('does not let one broken line block the others for ever', async () => {
  faults = Array<Fault>(30).fill(500);
  await write('-10');
  for (let i = 0; i < 11; i++) await sync();
  expect(await loadOutbox()).toMatchObject([{ state: 'review' }]);
});

it('sends once when asked twice at the same time', async () => {
  faults = ['offline', 'offline'];
  await write('-10');
  await sync();
  faults = [];
  requests = [];
  await Promise.all([sync(), sync()]);
  expect(requests).toHaveLength(1);
});

it('throws away what the old app left on the phone, unsent', async () => {
  const old = await new Promise<IDBDatabase>((resolve) => {
    const request = indexedDB.open('hesabaty', 1);
    request.onupgradeneeded = () =>
      request.result
        .createObjectStore('outbox', { keyPath: 'uuid' })
        .put({ uuid: 'old', order: 1, state: 'waiting', input: { type: 'expense' } });
    request.onsuccess = () => resolve(request.result);
  });
  old.close();

  await write('-10');
  await sync();
  forgetOldApp();
  await sync();
  await vi.waitFor(async () =>
    expect((await indexedDB.databases()).map((d) => d.name)).toEqual(['hesabaty-notebook']),
  );
  expect(saved()).toEqual(['-10']);
  await change('outbox', () => undefined);
});
