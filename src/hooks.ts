import { useStore } from './store';
import { rankSource } from './components/ui';

/** اقتراحات أماكن المدخرات من اللي اتكتب قبل كده */
export function usePlaceSource() {
  const { d } = useStore();
  const m = new Map<string, number>();
  for (const s of d.savings) if (s.place) m.set(s.place, (m.get(s.place) || 0) + 1);
  for (const a of d.assets) if (a.place) m.set(a.place, (m.get(a.place) || 0) + 1);
  return rankSource([...m.entries()].map(([label, count]) => ({ label, count, date: '' })));
}
