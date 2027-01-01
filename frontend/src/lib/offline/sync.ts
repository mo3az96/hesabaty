import { AxiosError } from 'axios';

import { errorMessage, http } from '@/lib/api';
import type { Line, NewLine } from '@/lib/types';

import { drop, loadOutbox, type Outgoing, put } from './outbox';

/** Shorter than usual: giving up is harmless here, the line stays on the phone. */
const SEND_TIMEOUT = 10_000;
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

async function send({ line, undone }: Outgoing) {
  const config = { timeout: SEND_TIMEOUT };
  const { data } = await http.post<{ data: Line }>('/lines', line, config);
  if (undone)
    await http.delete(`/lines/${line.uuid}`, {
      ...config,
      params: { version: data.data.version },
    });
}

export interface Report {
  sent: number;
  refused: number;
  /** Something is still waiting for the connection or the server. */
  later: boolean;
}

/** Sends the first one. True when there may be another to send. */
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
    const unsure = item.unsure || status === 0 || status >= 500;
    if (answer === 'refused' || failures >= MOST_FAILURES) {
      // Taken back already. If the server has it after all, it is in the list there.
      if (item.undone) {
        await drop(item.uuid);
        return true;
      }
      await put({
        ...item,
        state: 'review',
        failures: 0,
        unsure,
        problem: errorMessage(error),
      });
      report.refused++;
      return true;
    }
    if (failures !== item.failures || unsure !== !!item.unsure)
      await put({ ...item, failures, unsure });
    report.later = answer === 'later';
    return false;
  }
  // Only now that the server has it.
  if (!item.undone) onSent(item.line);
  await drop(item.uuid);
  report.sent++;
  return true;
}

let running: Promise<Report> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let delay = FIRST_DELAY;
let onSent: (line: NewLine) => void = () => {};
let onReport: (report: Report) => void = () => {};

export function setReporter(sent: typeof onSent, finished: typeof onReport) {
  onSent = sent;
  onReport = finished;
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

/** Sends a refused line again. */
export async function retry(item: Outgoing): Promise<void> {
  await alone(() => put({ ...item, state: 'waiting', problem: undefined, failures: 0 }));
  void sync();
}

/** False when it had already gone out, so there is nothing left here to take back. */
export function discard(uuid: string): Promise<boolean> {
  return alone(async () => {
    const item = (await loadOutbox()).find((i) => i.uuid === uuid);
    if (!item) return false;
    if (item.unsure) await put({ ...item, undone: true, state: 'waiting', failures: 0 });
    else await drop(uuid);
    return true;
  });
}
