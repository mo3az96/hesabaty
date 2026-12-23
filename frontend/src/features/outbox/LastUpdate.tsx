import { ar } from '@/i18n/ar';
import { momentName } from '@/lib/dates';
import { useSummary } from '@/lib/summary';

/** When the numbers on screen came from the server. */
export function LastUpdate() {
  const { dataUpdatedAt } = useSummary();
  if (!dataUpdatedAt) return null;
  return (
    <>
      {ar.outbox.updated}: {momentName(dataUpdatedAt)}
    </>
  );
}
