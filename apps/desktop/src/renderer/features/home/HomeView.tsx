import { History, LogIn, Plus, Users } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { VortexMark } from '../../components/VortexMark';

const buttonBase =
  'flex items-center gap-2 rounded-lg px-4 py-2.5 font-medium disabled:cursor-not-allowed disabled:border-line disabled:bg-raised disabled:text-muted border';

export function HomeView() {
  return (
    <div className="flex min-h-full flex-col">
      <section className="relative flex min-h-80 flex-1 items-end overflow-hidden border-b border-line p-8">
        <VortexMark
          size={560}
          strokeWidth={1.2}
          className="animate-orbit pointer-events-none absolute -top-12 -right-28 size-80 opacity-60 lg:-top-28 lg:-right-24 lg:size-140"
        />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            Abra uma sala e jogue com a tela aberta
          </h1>
          <p id="rooms-unavailable" className="mt-3 leading-relaxed text-muted">
            As salas ainda estão em desenvolvimento e não funcionam nesta versão.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled
              aria-describedby="rooms-unavailable"
              className={`${buttonBase} border-azure bg-azure text-void`}
            >
              <Plus aria-hidden size={18} />
              Criar sala
            </button>
            <button
              type="button"
              disabled
              aria-describedby="rooms-unavailable"
              className={`${buttonBase} border-line bg-raised`}
            >
              <LogIn aria-hidden size={18} />
              Entrar com código
            </button>
          </div>
        </div>
      </section>
      <div className="grid gap-8 p-8 lg:grid-cols-2">
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className="mb-4 text-base font-semibold">
            Salas recentes
          </h2>
          <EmptyState
            icon={History}
            title="Nenhuma sala por aqui"
            description="As salas em que você entrar vão aparecer nesta lista."
          />
        </section>
        <section aria-labelledby="friends-title">
          <h2 id="friends-title" className="mb-4 text-base font-semibold">
            Amigos online
          </h2>
          <EmptyState
            icon={Users}
            title="Lista ainda indisponível"
            description="Ela depende das contas de usuário, que chegam em uma próxima versão."
          />
        </section>
      </div>
    </div>
  );
}
