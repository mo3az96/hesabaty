import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { Field } from '@/components/Field';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { errorBody, errorMessage, http } from '@/lib/api';

const schema = z
  .object({
    current_password: z.string().min(1, ar.errors.required),
    password: z.string().min(10, ar.errors.minPassword),
    password_confirmation: z.string(),
  })
  .refine((v) => v.password === v.password_confirmation, {
    path: ['password_confirmation'],
    message: ar.errors.passwordMismatch,
  });

const fields = [
  ['current_password', ar.auth.currentPassword, 'current-password'],
  ['password', ar.auth.newPassword, 'new-password'],
  ['password_confirmation', ar.auth.confirmPassword, 'new-password'],
] as const;

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { current_password: '', password: '', password_confirmation: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await http.post('/auth/change-password', values);
      toast.success(ar.auth.passwordChanged);
      onDone();
    } catch (error) {
      const server = errorBody(error).errors ?? {};
      const known = fields.filter(([name]) => server[name]);
      known.forEach(([name]) => form.setError(name, { message: server[name]![0] }));
      if (known.length === 0) toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {fields.map(([name, label, autoComplete]) => (
        <Field key={name} id={name} label={label} error={errors[name]?.message}>
          <PasswordInput id={name} autoComplete={autoComplete} {...form.register(name)} />
        </Field>
      ))}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {ar.common.save}
      </Button>
    </form>
  );
}
