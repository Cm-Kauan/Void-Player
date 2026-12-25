import { friendRequestInputSchema, type Friend, type PublicUser } from '@vortex/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure, Loading } from '../../components/LoadState';
import { useNotify } from '../../components/Notices';
import { PersonRow } from '../../components/PersonRow';
import { FormError, TextField } from '../../components/TextField';
import { useSchemaForm } from '../../hooks/useSchemaForm';
import { queryKeys } from '../../services/api/keys';
import { useSession } from '../../services/session/SessionContext';
import { useFriendAction, useFriends } from './useFriends';

function AddFriendForm() {
  const session = useSession();
  const queryClient = useQueryClient();
  const notify = useNotify();
  const form = useSchemaForm(friendRequestInputSchema, async (body, element) => {
    await session.request('/friends/requests', z.undefined(), { method: 'POST', body });
    element.reset();
    notify(`Pedido enviado para @${body.username}.`);
    await queryClient.invalidateQueries({ queryKey: queryKeys.friends });
  });
  return (
    <form noValidate onSubmit={form.onSubmit} className="max-w-lg">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <TextField name="username" label="Adicionar pelo nome de usuário" autoComplete="off" />
        </div>
        <Button type="submit" variant="primary" disabled={form.pending}>
          Enviar pedido
        </Button>
      </div>
      <div className="mt-3 empty:hidden">
        <FormError message={form.fieldErrors['username'] ?? form.formError} />
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-8">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <ul className="max-w-2xl divide-y divide-line">{children}</ul>
    </section>
  );
}

export function FriendsView() {
  const { data, error, refetch } = useFriends();
  const accept = useFriendAction('accept');
  const remove = useFriendAction('remove');
  const [removing, setRemoving] = useState<Friend | null>(null);

  const removeButton = (user: PublicUser, label: string) => (
    <Button small onClick={() => remove.mutate(user.id)} disabled={remove.isPending}>
      {label}
    </Button>
  );

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Amigos</h1>
      <AddFriendForm />

      {!data && (
        <div className="mt-8">
          {error ? <LoadFailure error={error} onRetry={refetch} /> : <Loading />}
        </div>
      )}
      {data && data.incoming.length > 0 && (
        <Section title="Pedidos recebidos">
          {data.incoming.map((user) => (
            <PersonRow key={user.id} user={user}>
              <Button
                small
                variant="primary"
                onClick={() => accept.mutate(user.id)}
                disabled={accept.isPending}
              >
                Aceitar
              </Button>
              {removeButton(user, 'Recusar')}
            </PersonRow>
          ))}
        </Section>
      )}
      {data && data.outgoing.length > 0 && (
        <Section title="Pedidos enviados">
          {data.outgoing.map((user) => (
            <PersonRow key={user.id} user={user}>
              {removeButton(user, 'Cancelar pedido')}
            </PersonRow>
          ))}
        </Section>
      )}
      {data && data.friends.length > 0 && (
        <Section title="Seus amigos">
          {data.friends.map((friend) => (
            <PersonRow
              key={friend.id}
              user={friend}
              online={friend.online}
              detail={`@${friend.username}, ${friend.online ? 'online' : 'offline'}`}
            >
              <Button small onClick={() => setRemoving(friend)}>
                Remover
              </Button>
            </PersonRow>
          ))}
        </Section>
      )}
      {data?.friends.length === 0 && data.incoming.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={Users}
            title="Nenhum amigo ainda"
            description="Peça o nome de usuário de alguém e envie um pedido acima."
          />
        </div>
      )}

      {removing && (
        <Dialog title={`Remover ${removing.displayName}?`} onClose={() => setRemoving(null)}>
          <p className="text-muted">
            Vocês deixam de ver a presença um do outro. Para voltar, será preciso um novo pedido.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <Button onClick={() => setRemoving(null)}>Voltar</Button>
            <Button
              variant="danger"
              onClick={() => {
                remove.mutate(removing.id);
                setRemoving(null);
              }}
            >
              Remover amigo
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
