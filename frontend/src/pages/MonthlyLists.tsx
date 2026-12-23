import { WithData } from '@/components/WithData';
import { ContributorList, FixedItemList } from '@/features/manage/lists';

export function ContributorsPage() {
  return <WithData>{(data) => <ContributorList data={data} />}</WithData>;
}

export function FixedItemsPage() {
  return <WithData>{(data) => <FixedItemList data={data} />}</WithData>;
}
