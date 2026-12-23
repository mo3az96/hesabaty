import { Input } from '@/components/ui/input';
import { today } from '@/lib/dates';

/** The phone's own date picker. Clearing it means today. */
export function DateInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      id={id}
      type="date"
      value={value}
      onChange={(event) => onChange(event.target.value || today())}
    />
  );
}
