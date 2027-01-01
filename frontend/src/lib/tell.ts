import { toast } from 'sonner';

import { ar } from '@/i18n/ar';

/** One message at a time, with a way back for six seconds. */
export function tell(text: string, undo?: () => void) {
  toast(text, {
    id: 'notebook',
    duration: undo ? 6000 : 2500,
    action: undo && { label: ar.common.undo, onClick: undo },
  });
}
