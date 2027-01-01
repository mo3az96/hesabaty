import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { today } from '@/lib/dates';

/** The phone's own date picker. Clearing it means today. */
export function DateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      aria-label={ar.notebook.date}
      max={today()}
      type="date"
      value={value}
      onChange={(event) => onChange(event.target.value || today())}
    />
  );
}
