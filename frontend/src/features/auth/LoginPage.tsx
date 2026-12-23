import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { z } from 'zod';

import { Field } from '@/components/Field';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { errorMessage, fetchCsrfCookie, http } from '@/lib/api';
import { useOutbox } from '@/lib/offline/outbox';
import { sync } from '@/lib/offline/sync';
import { sessionKey, useSessionQuery } from '@/lib/session';
import type { Session } from '@/lib/types';

const schema = z.object({
  username: z.string().trim().min(1, ar.errors.required),
  password: z.string().min(1, ar.errors.required),
});

export function LoginPage() {
  const client = useQueryClient();
  const session = useSessionQuery();
  const unsent = useOutbox().length;
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  if (session.data) return <Navigate to="/" replace />;

  const submit = form.handleSubmit(async (values) => {
    try {
      await fetchCsrfCookie();
      const { data } = await http.post<{ data: Session }>('/auth/login', values);
      client.setQueryData(sessionKey, data.data);
      void sync();
    } catch (error) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 p-6">
      <header className="text-center">
        <img
          src={`${import.meta.env.BASE_URL}icon-192.png`}
          alt=""
          className="mx-auto mb-4 size-20 rounded-xl"
        />
        <h1 className="text-3xl font-extrabold">{ar.appName}</h1>
        <p className="mt-1 text-muted-foreground">{ar.auth.subtitle}</p>
      </header>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field id="username" label={ar.auth.username} error={errors.username?.message}>
          <Input
            id="username"
            dir="ltr"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            {...form.register('username')}
          />
        </Field>
        <Field id="password" label={ar.auth.password} error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            {...form.register('password')}
          />
        </Field>
        {unsent > 0 && (
          <p className="font-semibold text-warning">
            {ar.outbox.login}: {unsent}
          </p>
        )}
        {errors.root && (
          <p role="alert" className="font-semibold text-destructive">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {ar.auth.login}
        </Button>
      </form>
    </main>
  );
}
