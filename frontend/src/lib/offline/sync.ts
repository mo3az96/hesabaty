import { AxiosError } from 'axios';

import { ar } from '@/i18n/ar';
import { errorBody, errorMessage, http } from '@/lib/api';
import type { Operation } from '@/lib/types';

import { drop, loadOutbox, type Outgoing, put } from './outbox';

/** Shorter than usual: giving up is harmless here, the operation stays on the phone. */
export const SEND_TIMEOUT = 10_000;
const FIRST_DELAY = 5_000;
const LONGEST_DELAY = 300_000;
/** A server error that keeps coming back must not hold up everything behind it. */
const MOST_FAILURES = 10;

/** `later`: try again by itself. `login`: wait for me to sign in. `refused`: the server said no. */
export function verdict(error: unknown): 'later' | 'login' | 'refused' {
  if (!(error instanceof AxiosError)) return 'refused';
  const status = error.response?.status;
  if (status === 401 || status === 419) return 'login';
  return status === undefined || status === 408 || status === 429 || status >= 500
    ? 'later'
    : 'refused';
}

let tail: Promise<unknown> = Promise.resolve();

/** One at a time, in this tab and across tabs: nothing is changed while it is being sent. */
export function alone<T>(work: () => Promise<T>): Promise<T> {
  const next = tail.then(() =>
    'locks' in navigator ? (navigator.locks.request('outbox', work) as Promise<T>) : work(),
  );
  tail = next.catch(() => undefined);
  return next;
}

async function send({ input, uuid, accept_negative, changed }: Outgoing) {
  const body = { ...input, uuid, accept_negative };
  const { status, data } = await http.post<{ data: Operation }>('/operations', body, {
    timeout: SEND_TIMEOUT,
  });
  // 200 and not 201: an earlier attempt had arrived after all, so what was changed since is an edit.
  if (status === 200 && changed)
    await http.put(
      `/operations/${data.data.id}`,
      { ...body, version: data.data.version },
      { timeout: SEND_TIMEOUT },
    );
}

export interface Report {
  sent: number;
  refused: number;
  /** Something is still waiting for the connection or the server. */
  later: boolean;
}

async function step(report: Report): Promise<boolean> {
  const item = (await loadOutbox()).find((i) => i.state === 'waiting');
  if (!item) return false;
  try {
    await send(item);
  } catch (error) {
    const answer = verdict(error);
    const status = error instanceof AxiosError ? (error.response?.status ?? 0) : 0;
    // 503 is a release being installed.
    const failures = item.failures + (status >= 500 && status !== 503 ? 1 : 0);
    if (answer === 'refused' || failures >= MOST_FAILURES) {
      const body = errorBody(error) as { kind?: string; warnings?: string[] };
      await put({
        ...item,
        state: 'review',
        failures: 0,
        problem: body.warnings?.join('، ') || errorMessage(error),
        negative: body.kind === 'negative_balance',
      });
      report.refused++;
      return true;
    }
    if (failures !== item.failures) await put({ ...item, failures });
    report.later = answer === 'later';
    return false;
  }
  // Only now that the server has it.
  await drop(item.uuid);
  report.sent++;
  return true;
}

let running: Promise<Report> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let delay = FIRST_DELAY;
let onReport: (report: Report) => void = () => {};

export function setReporter(reporter: (report: Report) => void) {
  onReport = reporter;
}

/** Sends what is waiting, in order. Called again while busy, it joins the run that is going on. */
export function sync(): Promise<Report> {
  clearTimeout(timer);
  again = !!running;
  running ??= (async () => {
    const report: Report = { sent: 0, refused: 0, later: false };
    try {
      while (await alone(() => step(report)));
      delay = report.later && report.sent === 0 ? Math.min(delay * 2, LONGEST_DELAY) : FIRST_DELAY;
      if (report.later) timer = setTimeout(() => void sync(), delay);
    } finally {
      running = null;
    }
    if (report.sent || report.refused) onReport(report);
    // Something was added while this run was ending.
    if (again && !report.later) void sync();
    return report;
  })();
  return running;
}

/** What I decided about an operation in the list. It may have been sent a moment ago, hence `changed`. */
export async function correct(item: Outgoing, changes: Partial<Outgoing>): Promise<void> {
  await alone(() =>
    put({
      ...item,
      ...changes,
      state: 'waiting',
      problem: undefined,
      negative: undefined,
      failures: 0,
    }),
  );
  void sync();
}

/** False when it had already gone out, so there is nothing left here to discard. */
export function discard(uuid: string): Promise<boolean> {
  return alone(async () => {
    if (!(await loadOutbox()).some((i) => i.uuid === uuid)) return false;
    await drop(uuid);
    return true;
  });
}

export const waitingText = (count: number) => `${count} ${ar.outbox.waitingCount}`;
