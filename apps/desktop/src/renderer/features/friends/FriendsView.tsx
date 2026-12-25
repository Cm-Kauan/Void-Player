import { Users } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';

export function FriendsView() {
  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Amigos</h1>
      <EmptyState
        icon={Users}
        title="Lista ainda indisponível"
        description="Adicionar amigos depende das contas de usuário, que chegam em uma próxima versão."
      />
    </div>
  );
}
