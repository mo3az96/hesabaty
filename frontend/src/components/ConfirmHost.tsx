import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useQuestion } from '@/lib/confirm';

export function ConfirmHost() {
  const question = useQuestion();
  if (!question) return null;

  return (
    <Sheet title={question.title} onClose={() => question.answer(false)}>
      {question.lines.map((line) => (
        <p key={line} className="mb-2 text-warning">
          {line}
        </p>
      ))}
      {question.other && (
        <Button className="mt-5 w-full" onClick={() => question.answer('other')}>
          {question.other}
        </Button>
      )}
      <div className={question.other ? 'mt-2 flex gap-2' : 'mt-5 flex gap-2'}>
        <Button
          variant={question.other ? 'soft' : 'default'}
          className="flex-1"
          onClick={() => question.answer(true)}
        >
          {question.action}
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => question.answer(false)}>
          {ar.common.cancel}
        </Button>
      </div>
    </Sheet>
  );
}
