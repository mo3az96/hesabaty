import { http } from '@/lib/api';
import type { NewLine } from '@/lib/types';

import { add } from './outbox';
import { discard, sync } from './sync';

/** Writes a line down on the phone and sends it from there, so that it shows at once with or without a connection. */
export async function record(line: NewLine): Promise<void> {
  try {
    await add(line);
  } catch {
    // The phone stores nothing for this page (a private window): only the server can keep it.
    await http.post('/lines', line);
  }
  void sync();
}

/** Takes back a line that was just written, wherever it is by now. */
export async function takeBack(uuid: string): Promise<void> {
  if (await discard(uuid)) void sync();
  else await http.delete(`/lines/${uuid}`, { params: { version: 1 } });
}
