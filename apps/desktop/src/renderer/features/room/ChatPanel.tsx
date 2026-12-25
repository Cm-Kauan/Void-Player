import { MAX_MESSAGE_LENGTH, type ChatMessage } from '@vortex/contracts';
import clsx from 'clsx';
import { SendHorizontal } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LoadFailure, Loading } from '../../components/LoadState';
import { messageOf } from '../../services/api/http';
import { useMessages, useSendMessage } from './useRoom';

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const GROUP_WINDOW_MS = 5 * 60_000;

/** Mensagens seguidas da mesma pessoa aparecem sob um único nome. */
function startsGroup(message: ChatMessage, previous: ChatMessage | undefined): boolean {
  return (
    previous?.author.id !== message.author.id ||
    Date.parse(message.sentAt) - Date.parse(previous.sentAt) > GROUP_WINDOW_MS
  );
}

function MessageList({ messages }: { messages: ChatMessage[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const isAtEnd = useRef(true);

  // Acompanha as novas mensagens, a menos que a pessoa esteja lendo as antigas.
  useLayoutEffect(() => {
    const element = ref.current;
    if (element && isAtEnd.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  return (
    <div
      ref={ref}
      role="log"
      aria-label="Mensagens"
      tabIndex={0}
      onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
        isAtEnd.current = scrollHeight - scrollTop - clientHeight < 40;
      }}
      className="min-h-0 flex-1 overflow-y-auto px-6 py-4"
    >
      {messages.length === 0 && (
        <p className="text-muted">
          Nenhuma mensagem ainda. A conversa é apagada quando a sala é encerrada.
        </p>
      )}
      {messages.map((message, index) => {
        const isFirst = startsGroup(message, messages[index - 1]);
        return (
          <article key={message.id} className={clsx('flex gap-3', isFirst && index > 0 && 'mt-4')}>
            <div className="w-9 shrink-0">{isFirst && <Avatar user={message.author} />}</div>
            <div className="min-w-0 flex-1">
              {isFirst && (
                <p className="flex items-baseline gap-2">
                  <span className="truncate font-semibold">{message.author.displayName}</span>
                  <time dateTime={message.sentAt} className="shrink-0 text-xs text-muted">
                    {timeFormat.format(new Date(message.sentAt))}
                  </time>
                </p>
              )}
              <p className="leading-relaxed wrap-anywhere whitespace-pre-wrap select-text">
                {message.body}
              </p>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Composer({ roomId }: { roomId: string }) {
  const send = useSendMessage(roomId);
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    const body = text.trim();
    if (!body || pending) return;
    setPending(true);
    setError(null);
    try {
      await send(body);
      setText('');
    } catch (failure) {
      // O texto continua no campo para a pessoa tentar de novo.
      setError(messageOf(failure));
    } finally {
      setPending(false);
      input.current?.focus();
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void submit();
  }

  return (
    <form onSubmit={submit} className="border-t border-line p-4">
      {error && (
        <p role="alert" className="mb-2 text-bad">
          Mensagem não enviada. {error}
        </p>
      )}
      <div className="flex items-end gap-3">
        <textarea
          ref={input}
          rows={1}
          autoFocus
          aria-label="Mensagem"
          placeholder="Escreva para a sala"
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          readOnly={pending}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-line bg-void px-3 py-2.5 select-text placeholder:text-muted"
        />
        <Button type="submit" variant="primary" aria-label="Enviar" disabled={!text.trim()}>
          <SendHorizontal aria-hidden size={18} />
        </Button>
      </div>
    </form>
  );
}

export function ChatPanel({ roomId }: { roomId: string }) {
  const { data, error, refetch } = useMessages(roomId);
  return (
    <section aria-label="Chat" className="flex min-w-0 flex-1 flex-col">
      {data ? (
        <MessageList messages={data} />
      ) : (
        <div className="flex-1 p-6">
          {error ? <LoadFailure error={error} onRetry={refetch} /> : <Loading />}
        </div>
      )}
      <Composer roomId={roomId} />
    </section>
  );
}
