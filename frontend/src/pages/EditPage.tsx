import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';

import { Failed, Loading } from '@/components/States';
import { WithData } from '@/components/WithData';
import { AmountForm } from '@/features/operations/AmountForm';
import { hasForm } from '@/features/operations/describe';
import { EntryForm } from '@/features/operations/EntryForm';
import { TransferForm } from '@/features/operations/TransferForm';
import { http } from '@/lib/api';
import type { Operation } from '@/lib/types';

export function EditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const operation = useQuery({
    queryKey: ['operation', id],
    // Always a fresh copy: its version is what protects a newer edit.
    gcTime: 0,
    staleTime: Infinity,
    queryFn: async () => (await http.get<{ data: Operation }>(`/operations/${id}`)).data.data,
  });

  if (operation.isPending) return <Loading />;
  if (operation.isLoadingError)
    return <Failed error={operation.error} onRetry={() => void operation.refetch()} />;

  const editing = operation.data;
  const back = () => navigate(-1);

  return (
    <WithData>
      {(data) =>
        editing.is_transfer ? (
          <TransferForm data={data} editing={editing} onSaved={back} />
        ) : !hasForm(editing) ? (
          <AmountForm data={data} editing={editing} onSaved={back} />
        ) : (
          <EntryForm
            data={data}
            kind={editing.type === 'income' ? 'income' : 'expense'}
            editing={editing}
            onSaved={back}
          />
        )
      }
    </WithData>
  );
}
