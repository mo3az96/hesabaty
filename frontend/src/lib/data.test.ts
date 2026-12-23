import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';

import { ar } from '@/i18n/ar';

import { confirm } from './confirm';
import { askingFirst } from './data';

vi.mock('./confirm', () => ({ confirm: vi.fn() }));
beforeEach(() => vi.mocked(confirm).mockReset());

const refusal = (kind: string, warnings: string[] = [], short: object[] = []) =>
  new AxiosError('refused', undefined, undefined, undefined, {
    status: 409,
    data: { kind, warnings, short },
  } as AxiosResponse);

it('asks about a second salary, then about a balance, and sends both answers', async () => {
  vi.mocked(confirm).mockResolvedValue(true);
  const send = vi
    .fn()
    .mockRejectedValueOnce(refusal('second_salary', ['line']))
    .mockRejectedValueOnce(refusal('negative_balance'))
    .mockResolvedValue('saved');
  expect(await askingFirst(send)).toBe('saved');
  expect(send.mock.calls).toEqual([
    [false, false],
    [false, true],
    [true, true],
  ]);
  expect(vi.mocked(confirm).mock.calls[0]![0]).toMatchObject({
    title: ar.payday.secondTitle,
    lines: ['line'],
  });
});

it('saves nothing after a no, and never asks the same twice', async () => {
  const send = vi.fn().mockRejectedValue(refusal('second_salary'));
  vi.mocked(confirm).mockResolvedValueOnce(false);
  expect(await askingFirst(send)).toBeNull();
  expect(send).toHaveBeenCalledTimes(1);

  vi.mocked(confirm).mockResolvedValueOnce(true);
  await expect(askingFirst(send)).rejects.toThrow('refused');
  expect(send).toHaveBeenCalledTimes(3);
});

it('leaves other refusals alone', async () => {
  await expect(askingFirst(() => Promise.reject(refusal('stale')))).rejects.toThrow('refused');
  expect(confirm).not.toHaveBeenCalled();
});

it('does the other thing about a short wallet, and saves nothing', async () => {
  const short = [{ account_id: 1, amount: '30.00' }];
  const send = vi.fn().mockRejectedValue(refusal('negative_balance', ['line'], short));
  const run = vi.fn(() => Promise.resolve());
  const instead = vi.fn(() => ({ action: 'first', run }));
  vi.mocked(confirm).mockResolvedValue('other');
  expect(await askingFirst(send, instead)).toBeNull();
  expect(instead).toHaveBeenCalledWith(short);
  expect(vi.mocked(confirm).mock.calls[0]![0]).toMatchObject({ other: 'first' });
  expect(run).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});
