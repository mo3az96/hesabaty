import { RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';

import { Num } from '@/components/Num';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { dayName } from '@/lib/dates';
import { useOnline } from '@/lib/offline/connection';
import { useOutbox } from '@/lib/offline/outbox';
import { discard, retry, sync } from '@/lib/offline/sync';
import { useUpdateReady } from '@/lib/update';

const row =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-start text-sm font-bold [&_svg]:size-5 [&_svg]:shrink-0';

/** Speaks up only when something is not as usual: no connection, a line that was refused, a new version. */
export function StatusBar() {
  const online = useOnline();
  const items = useOutbox().filter((item) => !item.undone);
  const update = useUpdateReady();
  const refused = items.filter((item) => item.state === 'review');
  const stuck = online && items.some((item) => item.state === 'waiting' && item.failures > 0);
  if (online && !refused.length && !stuck && !update) return null;

  return (
    <div role="status" className="mb-3 space-y-2">
      {(!online || stuck) && (
        <p className={`${row} bg-muted text-muted-foreground`}>
          <WifiOff />
          {online ? ar.outbox.stuck : ar.outbox.offline}
        </p>
      )}
      {refused.map((item) => (
        <div key={item.uuid} className="rounded-lg bg-warning/10 p-3 text-sm">
          <p className="flex items-center gap-2 font-bold text-warning [&_svg]:size-5 [&_svg]:shrink-0">
            <TriangleAlert />
            {item.problem}
          </p>
          <p className="my-2 flex justify-between gap-3">
            <span className="[overflow-wrap:anywhere]">
              {item.line.description}، {dayName(item.line.date)}
            </span>
            <Num value={item.line.amount} signed />
          </p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => void retry(item)}>
              {ar.common.retry}
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => void discard(item.uuid).then(() => sync())}
            >
              {ar.common.delete}
            </Button>
          </div>
        </div>
      ))}
      {update && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${row} bg-accent text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
        >
          <RefreshCw />
          {ar.outbox.update}
          <span className="ms-auto text-primary">{ar.outbox.updateNow}</span>
        </button>
      )}
    </div>
  );
}
