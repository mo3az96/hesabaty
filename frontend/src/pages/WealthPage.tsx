import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { WithData } from '@/components/WithData';
import { AccountPicker } from '@/features/operations/AccountPicker';
import { Assets } from '@/features/wealth/AssetSection';
import { GainRow } from '@/features/wealth/GoldSection';
import { Jamiyas } from '@/features/wealth/JamiyaSection';
import { PeopleList } from '@/features/wealth/PeopleSection';
import { WorthCard } from '@/features/wealth/WorthCard';
import { ar } from '@/i18n/ar';
import { useWealth, useZakat } from '@/lib/data';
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

function DetailLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <dl className="min-w-0 flex-1 space-y-1">{children}</dl>
      <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function ZakatRows() {
  const zakat = useZakat().data;
  const saved = zakat?.records.find((r) => r.hijri_year === zakat.hijri.year);
  if (!zakat) return <Row label={ar.zakat.due}>{null}</Row>;
  return (
    <>
      <Row label={saved ? `${ar.zakat.title} ${saved.hijri_year}، ${ar.zakat.left}` : ar.zakat.due}>
        {(saved || zakat.due) && (
          <Money value={saved?.left ?? zakat.due ?? '0'} className="text-lg" />
        )}
      </Row>
      {!saved && zakat.undecided > 0 && (
        <div className="text-sm font-semibold text-warning">{ar.zakat.incomplete}</div>
      )}
    </>
  );
}

export function WealthPage() {
  const summary = useSummary();
  const wealth = useWealth();
  const failed = [summary, wealth].find((q) => q.isLoadingError);
  if (failed) return <Failed error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!summary.data || !wealth.data) return <Loading />;

  const { accounts, net_worth } = summary.data;
  const { gold, project, people, jamiyas, assets } = wealth.data;
  const byKey = (key: string) => accounts.find((a) => a.key === key)?.balance ?? '0';

  return (
    <div className="space-y-5">
      <WorthCard worth={net_worth} />

      <AccountPicker
        groups={[
          {
            title: ar.transfer.groups.wallets,
            accounts: accounts.filter((a) => a.kind === 'wallet' || a.kind === 'savings'),
          },
        ]}
      />

      <Section title={ar.manage.people}>
        <WithData>{(data) => <PeopleList people={people} data={data} />}</WithData>
      </Section>

      <Section title={ar.project.title}>
        <DetailLink to="/wealth/project">
          <Row label={ar.project.stake}>
            <Money value={byKey('project')} className="text-lg" />
          </Row>
          {isPositive(byKey('profit_due')) && (
            <Row label={ar.project.due}>
              <Money value={byKey('profit_due')} />
            </Row>
          )}
          {isPositive(project.next_profit) && (
            <Row label={`${ar.project.nextProfit}، ${dayName(project.next_date)}`}>
              <Money value={project.next_profit} />
            </Row>
          )}
        </DetailLink>
      </Section>

      <Section title={ar.setup.steps.jamiya}>
        <Jamiyas jamiyas={jamiyas} accounts={accounts} />
      </Section>
      <Section title={ar.setup.steps.gold}>
        <DetailLink to="/wealth/gold">
          {gold.lots.length === 0 ? (
            <Row label={ar.gold.empty}>{null}</Row>
          ) : (
            <>
              <Row label={gold.total.value ? ar.gold.value : ar.gold.cost}>
                <Money value={gold.total.value ?? gold.total.cost} className="text-lg" />
              </Row>
              {gold.total.gain && <GainRow gain={gold.total.gain} />}
            </>
          )}
        </DetailLink>
      </Section>
      <Section title={ar.assets.title}>
        <Assets assets={assets} />
      </Section>
      <Section title={ar.zakat.title}>
        <DetailLink to="/wealth/zakat">
          <ZakatRows />
        </DetailLink>
      </Section>

      <AccountPicker
        groups={[
          { title: ar.wealth.houseNote, accounts: accounts.filter((a) => a.kind === 'house') },
        ]}
      />
    </div>
  );
}
