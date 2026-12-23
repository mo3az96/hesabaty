import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DollarCard, GoldPriceCard } from '@/features/prices/PriceCards';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';

/** Named because their terms ask for it. */
const sources = [
  ['Exchange Rate API', 'https://www.exchangerate-api.com'],
  ['gold-api.com', 'https://gold-api.com'],
  ['goldprice.dev', 'https://goldprice.dev'],
] as const;

export function PricesPage() {
  const { act, busy } = useAct();

  return (
    <div className="space-y-3">
      <DollarCard />
      <GoldPriceCard />
      <Button
        variant="soft"
        className="w-full"
        disabled={busy}
        onClick={() => void act(() => http.post('/prices/refresh'))}
      >
        <RefreshCw className={busy ? 'animate-spin' : ''} />
        {ar.prices.refresh}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {ar.prices.credit}{' '}
        {sources.map(([name, url]) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            className="mx-1 inline-block py-2 underline"
          >
            {name}
          </a>
        ))}
      </p>
    </div>
  );
}
