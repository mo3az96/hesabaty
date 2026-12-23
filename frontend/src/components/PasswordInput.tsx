import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useState, type InputHTMLAttributes } from 'react';

import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  (props, ref) => {
    const [shown, setShown] = useState(false);
    const Icon = shown ? EyeOff : Eye;

    return (
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          type={shown ? 'text' : 'password'}
          dir="ltr"
          className="pe-3 ps-12 text-start"
        />
        <button
          type="button"
          className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={shown ? ar.auth.hidePassword : ar.auth.showPassword}
          aria-pressed={shown}
          onClick={() => setShown((value) => !value)}
        >
          <Icon className="size-5" />
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';
