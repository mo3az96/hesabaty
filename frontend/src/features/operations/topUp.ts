import { useLocation, useNavigate } from 'react-router-dom';

import { ar } from '@/i18n/ar';
import type { Instead } from '@/lib/data';
import type { Account } from '@/lib/types';

/** Where the money of each everyday wallet comes from. */
const DRAWERS: Record<string, string> = { pocket: 'drawer', house_week: 'house_drawer' };

/**
 * When an everyday wallet is short: moves the missing amount into it first, then comes back. What was typed waits in the
 * history entry of this page, so it is there again however I come back.
 */
export function useTopUp<Draft>(accounts: Account[]) {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const here = pathname + search;
  const draft = (state as { draft?: Draft } | null)?.draft;

  const instead =
    (typed: Draft): Instead =>
    (short) => {
      for (const { account_id, amount } of short) {
        const wallet = accounts.find((a) => a.id === account_id);
        const drawer = accounts.find((a) => a.key === DRAWERS[wallet?.key ?? '']);
        if (!wallet || !drawer) continue;
        return {
          action: ar.entry.topUp,
          run: async () => {
            await navigate(here, { replace: true, state: { draft: typed } });
            await navigate(`/transfer?from=${drawer.id}&to=${wallet.id}&amount=${amount}`);
          },
        };
      }
      return undefined;
    };

  /** Once saved, coming back here must not bring it up again. */
  const forget = () => {
    if (draft) void navigate(here, { replace: true, state: null });
  };

  return { draft, instead, forget };
}
