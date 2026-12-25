import { meSchema, updateMeInputSchema, type Me } from '@vortex/contracts';
import { Button } from '../../components/Button';
import { useNotify } from '../../components/Notices';
import { FormError, TextField } from '../../components/TextField';
import { useSchemaForm } from '../../hooks/useSchemaForm';
import { useSession } from '../../services/session/SessionContext';

export function ProfileSection({ user }: { user: Me }) {
  const session = useSession();
  const notify = useNotify();
  const form = useSchemaForm(updateMeInputSchema, async (body) => {
    session.updateUser(await session.request('/me', meSchema, { method: 'PATCH', body }));
    notify('Nome atualizado.');
  });
  return (
    <section aria-labelledby="profile-title">
      <h2 id="profile-title" className="mb-1 text-base font-semibold">
        Perfil
      </h2>
      <p className="mb-4 text-muted select-text">
        @{user.username}, {user.email}
      </p>
      <form noValidate onSubmit={form.onSubmit} className="flex items-end gap-3">
        <div className="flex-1">
          <TextField
            name="displayName"
            label="Nome exibido"
            defaultValue={user.displayName}
            autoComplete="off"
          />
        </div>
        <Button type="submit" disabled={form.pending}>
          Salvar nome
        </Button>
      </form>
      <div className="mt-3 empty:hidden">
        <FormError message={form.fieldErrors['displayName'] ?? form.formError} />
      </div>
      <Button className="mt-5" onClick={() => session.logout()}>
        Sair da conta
      </Button>
    </section>
  );
}
