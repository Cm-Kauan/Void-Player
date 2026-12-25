import { createRoomInputSchema, joinRoomInputSchema } from '@vortex/contracts';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { FormError, TextField } from '../../components/TextField';
import { useSchemaForm } from '../../hooks/useSchemaForm';
import { useEnterRoom } from '../room/useRoom';

interface RoomDialogProps {
  onClose: () => void;
  onEntered: () => void;
}

export function CreateRoomDialog({ onClose, onEntered }: RoomDialogProps) {
  const enter = useEnterRoom();
  const form = useSchemaForm(createRoomInputSchema, (input) => enter(input).then(onEntered));
  return (
    <Dialog title="Criar sala" onClose={onClose}>
      <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
        <TextField
          name="name"
          label="Nome da sala"
          placeholder="Noite de jogos"
          autoComplete="off"
          autoFocus
          error={form.fieldErrors['name']}
        />
        <FormError message={form.formError} />
        <Button type="submit" variant="primary" disabled={form.pending}>
          {form.pending ? 'Criando' : 'Criar sala'}
        </Button>
      </form>
    </Dialog>
  );
}

export function JoinRoomDialog({ onClose, onEntered }: RoomDialogProps) {
  const enter = useEnterRoom();
  const form = useSchemaForm(joinRoomInputSchema, (input) => enter(input).then(onEntered));
  return (
    <Dialog title="Entrar com código" onClose={onClose}>
      <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
        <TextField
          name="code"
          label="Código da sala"
          placeholder="ABCD-2345"
          autoComplete="off"
          autoFocus
          error={form.fieldErrors['code']}
        />
        <FormError message={form.formError} />
        <Button type="submit" variant="primary" disabled={form.pending}>
          {form.pending ? 'Entrando' : 'Entrar na sala'}
        </Button>
      </form>
    </Dialog>
  );
}
