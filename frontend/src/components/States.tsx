import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { errorMessage } from '@/lib/api';

export function Loading() {
  return (
    <div role="status" aria-label={ar.common.loading} className="animate-pulse space-y-3">
      <div className="h-28 rounded-xl bg-muted" />
      <div className="h-24 rounded-xl bg-muted" />
      <div className="h-24 rounded-xl bg-muted" />
    </div>
  );
}

export function Failed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-4 rounded-xl border bg-card p-6 text-center">
      <p className="font-bold">{ar.errors.title}</p>
      <p className="text-muted-foreground">{errorMessage(error)}</p>
      <Button variant="soft" onClick={onRetry}>
        {ar.common.retry}
      </Button>
    </div>
  );
}
