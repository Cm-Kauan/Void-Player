import { loginInputSchema, registerInputSchema } from '@vortex/contracts';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { FormError, TextField } from '../../components/TextField';
import { VortexMark } from '../../components/VortexMark';
import { useSchemaForm } from '../../hooks/useSchemaForm';
import { useSession } from '../../services/session/SessionContext';

function LoginForm() {
  const session = useSession();
  const form = useSchemaForm(loginInputSchema, (input) => session.login(input));
  return (
    <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <TextField
        name="email"
        type="email"
        label="E-mail"
        autoComplete="email"
        autoFocus
        error={form.fieldErrors['email']}
      />
      <TextField
        name="password"
        type="password"
        label="Senha"
        autoComplete="current-password"
        error={form.fieldErrors['password']}
      />
      <FormError message={form.formError} />
      <Button type="submit" variant="primary" disabled={form.pending}>
        {form.pending ? 'Entrando' : 'Entrar'}
      </Button>
    </form>
  );
}

function RegisterForm() {
  const session = useSession();
  const form = useSchemaForm(registerInputSchema, (input) => session.register(input));
  return (
    <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <TextField
        name="displayName"
        label="Como quer ser chamado"
        autoComplete="nickname"
        autoFocus
        error={form.fieldErrors['displayName']}
      />
      <TextField
        name="username"
        label="Nome de usuário"
        hint="Seus amigos usam este nome para adicionar você."
        autoComplete="username"
        error={form.fieldErrors['username']}
      />
      <TextField
        name="email"
        type="email"
        label="E-mail"
        autoComplete="email"
        error={form.fieldErrors['email']}
      />
      <TextField
        name="password"
        type="password"
        label="Senha"
        hint="Pelo menos 10 caracteres."
        autoComplete="new-password"
        error={form.fieldErrors['password']}
      />
      <FormError message={form.formError} />
      <Button type="submit" variant="primary" disabled={form.pending}>
        {form.pending ? 'Criando conta' : 'Criar conta'}
      </Button>
    </form>
  );
}

export function AuthScreen({ expired }: { expired: boolean }) {
  const [isRegistering, setRegistering] = useState(false);
  return (
    <main className="relative flex min-h-0 flex-1 overflow-hidden border-t border-line bg-panel">
      <VortexMark
        size={760}
        strokeWidth={1.2}
        className="animate-orbit pointer-events-none absolute top-1/2 -right-52 -mt-95 opacity-50"
      />
      <div className="relative flex w-full max-w-120 flex-col overflow-y-auto bg-panel px-10 py-8">
        <div className="my-auto">
          <h1 className="text-2xl font-semibold tracking-tight">
            {isRegistering ? 'Crie sua conta' : 'Entre no Vortex'}
          </h1>
          <p className="mt-2 mb-7 text-muted">
            {isRegistering
              ? 'Depois, é só chamar os amigos para uma sala.'
              : 'Suas salas e amigos esperam por você.'}
          </p>
          {expired && !isRegistering && (
            <p role="status" className="mb-5 text-warn">
              Sua sessão expirou. Entre novamente.
            </p>
          )}
          {isRegistering ? <RegisterForm /> : <LoginForm />}
          <p className="mt-6 text-muted">
            {isRegistering ? 'Já tem conta?' : 'Ainda não tem conta?'}{' '}
            <button
              type="button"
              onClick={() => setRegistering(!isRegistering)}
              className="font-medium text-azure hover:underline"
            >
              {isRegistering ? 'Entrar' : 'Criar conta'}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
