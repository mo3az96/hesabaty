import { useNavigate, useSearchParams } from 'react-router-dom';

import { Segmented } from '@/components/Choice';
import { WithData } from '@/components/WithData';
import { EntryForm } from '@/features/operations/EntryForm';
import { ar } from '@/i18n/ar';

export function AddPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') === 'income' ? 'income' : 'expense';
  const house = params.get('kind') === 'house';

  return (
    <div className="space-y-4">
      <Segmented
        label={ar.entry.kind}
        options={[
          ['expense', ar.entry.expense],
          ['income', ar.entry.income],
          ['transfer', ar.entry.transfer],
        ]}
        value={kind}
        onChange={(next) =>
          next === 'transfer'
            ? navigate('/transfer', { replace: true })
            : setParams({ kind: next }, { replace: true })
        }
      />
      <WithData>
        {(data) => (
          <EntryForm
            key={kind}
            data={data}
            kind={house ? 'house_expense' : kind}
            account={Number(params.get('account')) || undefined}
          />
        )}
      </WithData>
    </div>
  );
}
