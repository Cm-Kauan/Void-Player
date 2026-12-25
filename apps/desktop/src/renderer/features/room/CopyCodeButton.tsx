import { formatRoomCode } from '@vortex/contracts';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';

export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const text = formatRoomCode(code);
  const Icon = copied ? Check : Copy;

  async function copy(): Promise<void> {
    await window.vortex.copyText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2_000);
  }

  return (
    <Button small onClick={copy} aria-label={copied ? 'Código copiado' : `Copiar código ${text}`}>
      <span className="tracking-wider tabular-nums">{text}</span>
      <Icon aria-hidden size={15} className={copied ? 'text-ok' : 'text-muted'} />
    </Button>
  );
}
