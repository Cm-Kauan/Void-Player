import type { Participant } from '@vortex/contracts';
import { Crown, Mic, MicOff } from 'lucide-react';
import { PersonRow } from '../../components/PersonRow';
import { VolumeSlider } from '../../components/VolumeSlider';
import type { ActiveMedia } from '../../services/media/useRoomMedia';

interface ParticipantRowProps {
  person: Participant;
  isOwner: boolean;
  isMe: boolean;
  activeMedia: ActiveMedia | null;
}

export function ParticipantRow({ person, isOwner, isMe, activeMedia }: ParticipantRowProps) {
  const voice = activeMedia?.state.people[person.id];
  const MicIcon = voice?.micOn ? Mic : MicOff;
  return (
    <>
      <PersonRow
        user={person}
        online={person.connected}
        speaking={voice?.speaking ?? false}
        {...(!person.connected && { detail: 'Reconectando' })}
        badge={
          isOwner && (
            <Crown role="img" aria-label="Administrador" size={14} className="shrink-0 text-warn" />
          )
        }
      >
        {voice && (
          <MicIcon
            role="img"
            aria-label={voice.micOn ? 'Microfone ligado' : 'Microfone desligado'}
            size={16}
            className={voice.micOn ? 'text-ok' : 'text-muted'}
          />
        )}
      </PersonRow>
      {voice && !isMe && (
        <li className="mb-2 pl-12">
          <VolumeSlider
            label={`Volume da voz de ${person.displayName}`}
            value={voice.voiceVolume}
            onChange={(value) => activeMedia.media.setVoiceVolume(person.id, value)}
          />
        </li>
      )}
    </>
  );
}
