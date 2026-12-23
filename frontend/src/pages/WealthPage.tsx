import type { ReactNode } from 'react';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Card } from '@/components/ui/card';
import { AccountPicker } from '@/features/operations/AccountPicker';
import { Assets } from '@/features/wealth/AssetSection';
import { GoldLots, GoldPriceCard } from '@/features/wealth/GoldSection';
import { Jamiyas } from '@/features/wealth/JamiyaSection';
import { WorthCard } from '@/features/wealth/WorthCard';
import { ar } from '@/i18n/ar';
import { useWealth } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { isPositive } from '@/lib/money';
import { useSummary } from '@/lib/summary';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-bold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function WealthPage() {
  const summary = useSummary();
  const wealth = useWealth();
  const failed = [summary, wealth].find((q) => q.isError);
  if (failed) return <Failed error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!summary.data || !wealth.data) return <Loading />;

  const { accounts, net_worth } = summary.data;
  const { gold, project, jamiyas, assets } = wealth.data;

  return (
    <div className="space-y-5">
      <WorthCard worth={net_worth} />

      <AccountPicker
        groups={[
          {
            title: ar.transfer.groups.wallets,
            accounts: accounts.filter((a) => a.kind === 'wallet' || a.kind === 'savings'),
          },
          {
            title: ar.transfer.groups.others,
            accounts: accounts.filter(
              // The loan with the household fund is only worth showing while there is one.
              (a) =>
                ['person', 'project', 'profit_due'].includes(a.kind) ||
                (a.kind === 'fund_loan' && /[1-9]/.test(a.balance)),
            ),
          },
        ]}
      />

      {isPositive(project.next_profit) && (
        <Card>
          <dl>
            <Row label={`${ar.project.nextProfit}، ${dayName(project.next_date)}`}>
              <Money value={project.next_profit} />
            </Row>
          </dl>
        </Card>
      )}

      <Section title={ar.setup.steps.jamiya}>
        <Jamiyas jamiyas={jamiyas} accounts={accounts} />
      </Section>
      <Section title={ar.setup.steps.gold}>
        <div className="space-y-2">
          <GoldLots lots={gold.lots} />
          {gold.lots.length > 0 && <GoldPriceCard price={gold.price} />}
        </div>
      </Section>
      <Section title={ar.assets.title}>
        <Assets assets={assets} />
      </Section>

      <AccountPicker
        groups={[
          { title: ar.wealth.houseNote, accounts: accounts.filter((a) => a.kind === 'house') },
        ]}
      />
    </div>
  );
}
