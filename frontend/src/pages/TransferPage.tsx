import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { Segmented } from '@/components/Choice';
import { WithData } from '@/components/WithData';
import { TransferForm } from '@/features/operations/TransferForm';
import { ar } from '@/i18n/ar';
import { cleanAmount } from '@/lib/money';

export function TransferPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { key } = useLocation();
  const id = (name: string) => Number(params.get(name)) || undefined;

  return (
    <div className="space-y-4">
      <Segmented
        label={ar.entry.kind}
        options={[
          ['expense', ar.entry.expense],
          ['income', ar.entry.income],
          ['transfer', ar.entry.transfer],
        ]}
        value="transfer"
        onChange={(next) => next !== 'transfer' && navigate(`/add?kind=${next}`, { replace: true })}
      />
      <WithData>
        {(data) => (
          <TransferForm
            key={params.toString()}
            data={data}
            from={id('from')}
            to={id('to')}
            amount={cleanAmount(params.get('amount') ?? '')}
            loan={data.transfers.find((t) => t.from === id('from') && t.to === id('to'))?.as_loan}
            // Back to where it was started from: home, a person, the project.
            onSaved={() => (key === 'default' ? navigate('/') : navigate(-1))}
          />
        )}
      </WithData>
    </div>
  );
}
