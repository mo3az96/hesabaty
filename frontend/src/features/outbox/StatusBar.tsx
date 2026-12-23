import { ChevronLeft, CloudUpload, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { ar } from '@/i18n/ar';
import { useOnline } from '@/lib/offline/connection';
import { useOutbox } from '@/lib/offline/outbox';
import { waitingText } from '@/lib/offline/sync';
import { useUpdateReady } from '@/lib/update';

import { LastUpdate } from './LastUpdate';

const row =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-start text-sm font-bold [&_svg]:size-5 [&_svg]:shrink-0';
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function ToList({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <Link to="/outbox" className={`${row} ${tone} ${focus}`}>
      {children}
      <ChevronLeft className="ms-auto" />
    </Link>
  );
}

/** Speaks up only when something is not as usual: no connection, operations still on the phone, a new version. */
export function StatusBar() {
  const online = useOnline();
  const items = useOutbox();
  const update = useUpdateReady();
  const review = items.filter((i) => i.state === 'review').length;
  const waiting = items.length - review;
  if (online && !items.length && !update) return null;

  return (
    <div role="status" className="mb-3 space-y-2">
      {!online && (
        <p className={`${row} bg-muted text-muted-foreground`}>
          <WifiOff />
          <span>
            {ar.outbox.offline}. <LastUpdate />
          </span>
        </p>
      )}
      {review > 0 && (
        <ToList tone="bg-warning/10 text-warning">
          <TriangleAlert />
          {review} {ar.outbox.reviewCount}
        </ToList>
      )}
      {waiting > 0 && (
        <ToList tone="bg-accent text-accent-foreground">
          <CloudUpload />
          {waitingText(waiting)}
        </ToList>
      )}
      {update && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${row} bg-accent text-accent-foreground ${focus}`}
        >
          <RefreshCw />
          {ar.outbox.update}
          <span className="ms-auto text-primary">{ar.outbox.updateNow}</span>
        </button>
      )}
    </div>
  );
}
