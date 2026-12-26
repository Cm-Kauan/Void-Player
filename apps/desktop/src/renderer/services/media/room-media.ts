import {
  AudioPresets,
  ConnectionState,
  DisconnectReason,
  LocalVideoTrack,
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
} from 'livekit-client';
import type { VortexBridge } from '../../../shared/ipc';
import { captureConstraints, videoPublishOptions, type ShareOptions } from './quality';
import { readSample, type ShareSample } from './share-stats';

export interface PersonMedia {
  micOn: boolean;
  speaking: boolean;
  /** De 0 a 1. */
  voiceVolume: number;
}

export interface StreamInfo {
  userId: string;
  /** Muda quando o LiveKit troca as faixas, como depois de uma reconexão completa. */
  tracksKey: string;
  hasAudio: boolean;
  /** De 0 a 1. */
  volume: number;
}

export interface MediaState {
  /** `replaced`: a mesma conta entrou nesta sala em outro computador. */
  connection: 'connecting' | 'connected' | 'reconnecting' | 'replaced';
  mic: 'off' | 'starting' | 'on';
  share: 'off' | 'starting' | 'live';
  sharesAudio: boolean;
  /** Só quem está conectado à mídia, inclusive a própria pessoa. */
  people: Readonly<Record<string, PersonMedia>>;
  /** Transmissões das outras pessoas. */
  streams: readonly StreamInfo[];
}

interface MediaOptions {
  url: string;
  requestToken: () => Promise<string>;
  capture: Pick<VortexBridge, 'chooseCaptureSource' | 'captureEnded'>;
  onNotice: (text: string) => void;
}

const RETRY_MS = 2_000;
const { Microphone, ScreenShare, ScreenShareAudio } = Track.Source;

/** Ainda ausente dos tipos: tira da captura o som que o próprio app toca. */
const systemAudio = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  restrictOwnAudio: true,
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Voz e transmissão de uma sala. Nada é capturado sem uma ação da pessoa:
 * o microfone começa desligado e a tela depende da escolha feita no app.
 */
export class RoomMedia {
  readonly #room: Room;
  readonly #listeners = new Set<() => void>();
  readonly #voiceVolumes = new Map<string, number>();
  readonly #streamVolumes = new Map<string, number>();
  #state: MediaState = {
    connection: 'connecting',
    mic: 'off',
    share: 'off',
    sharesAudio: false,
    people: {},
    streams: [],
  };
  #capture: MediaStream | undefined;
  #micWanted = false;
  #stopped = false;
  #connecting = false;

  constructor(private readonly options: MediaOptions) {
    this.#room = new Room({
      // Pausa ou reduz o vídeo conforme o tamanho em que aparece, e só codifica o que alguém vê.
      adaptiveStream: { pixelDensity: 'screen' },
      dynacast: true,
      publishDefaults: { stopMicTrackOnMute: true },
    });
    const refresh = () => this.#refresh();
    this.#room
      .on(RoomEvent.ParticipantConnected, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.TrackUnpublished, refresh)
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.LocalTrackPublished, refresh)
      .on(RoomEvent.ActiveSpeakersChanged, refresh)
      .on(RoomEvent.TrackSubscribed, (track, _publication, person) =>
        this.#onSubscribed(track, person),
      )
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
        refresh();
      })
      .on(RoomEvent.LocalTrackUnpublished, ({ source }) => {
        // Numa reconexão completa, o LiveKit despublica e republica as faixas: isso não encerra nada.
        const isReconnecting = this.#room.state !== ConnectionState.Connected;
        if (source === ScreenShare && this.#capture && !isReconnecting) this.#onShareLost();
        refresh();
      })
      // Numa queda curta, o LiveKit tenta primeiro retomar a conexão e só avisa `SignalReconnecting`.
      .on(RoomEvent.SignalReconnecting, () => this.#update({ connection: 'reconnecting' }))
      .on(RoomEvent.Reconnecting, () => this.#update({ connection: 'reconnecting' }))
      .on(RoomEvent.Reconnected, () => this.#update({ connection: 'connected' }))
      .on(RoomEvent.Disconnected, (reason) => this.#onDisconnected(reason));
  }

  readonly getState = (): MediaState => this.#state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Conecta e insiste até conseguir ou até `stop`. */
  async start(): Promise<void> {
    // Uma tentativa que falha também avisa "desconectado"; só pode haver uma em andamento.
    if (this.#connecting) return;
    this.#connecting = true;
    this.#update({ connection: 'connecting' });
    while (!this.#stopped) {
      try {
        const token = await this.options.requestToken();
        if (this.#stopped) break;
        await this.#room.connect(this.options.url, token);
        break;
      } catch {
        await wait(RETRY_MS);
      }
    }
    this.#connecting = false;
    if (this.#stopped) return void this.#room.disconnect();
    this.#update({ connection: 'connected' });
    this.#refresh();
    if (this.#micWanted) await this.setMicrophone(true);
  }

  /** Encerra tudo: solta microfone e tela e sai da mídia. */
  async stop(): Promise<void> {
    this.#stopped = true;
    this.#releaseCapture();
    await this.#room.disconnect();
  }

  async setMicrophone(on: boolean): Promise<void> {
    this.#micWanted = on;
    this.#update({ mic: on ? 'starting' : 'off' });
    try {
      await this.#room.localParticipant.setMicrophoneEnabled(on);
    } catch (error) {
      this.#micWanted = false;
      this.options.onNotice(describeMicrophoneError(error));
    }
    this.#refresh();
  }

  /** Captura a fonte escolhida e transmite para a sala. */
  async startSharing(options: ShareOptions): Promise<void> {
    if (this.#state.share !== 'off') return;
    if (this.#state.connection !== 'connected') {
      throw new Error('Aguarde a conexão com a sala voltar.');
    }
    this.#update({ share: 'starting' });
    try {
      await this.options.capture.chooseCaptureSource({
        sourceId: options.sourceId,
        audio: options.audio,
      });
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: captureConstraints(options.quality),
        audio: options.audio ? systemAudio : false,
      });
      this.#capture = stream;
      // A pessoa pode ter saído da sala enquanto a captura abria.
      if (this.#stopped) return this.#releaseCapture();
      // A janela fechou ou o sistema interrompeu a captura.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (this.#capture === stream) this.#onShareLost();
      });
      await this.#publish(stream, options);
    } catch (error) {
      this.#releaseCapture();
      console.error('Falha ao transmitir:', error);
      throw new Error('Não foi possível capturar esta tela ou janela. Escolha outra.', {
        cause: error,
      });
    }
    this.#refresh();
    if (options.audio && !this.#state.sharesAudio) {
      this.options.onNotice('O sistema não entregou o som do PC. A transmissão segue sem som.');
    }
  }

  stopSharing(): void {
    const tracks = this.#capture?.getTracks() ?? [];
    this.#releaseCapture();
    for (const track of tracks) void this.#room.localParticipant.unpublishTrack(track);
    this.#refresh();
  }

  /** Desliga só o som do PC e mantém a imagem. */
  stopSharingAudio(): void {
    for (const track of this.#capture?.getAudioTracks() ?? []) {
      track.stop();
      this.#capture?.removeTrack(track);
      void this.#room.localParticipant.unpublishTrack(track);
    }
  }

  async readShareSample(): Promise<ShareSample | null> {
    const track = this.#room.localParticipant.getTrackPublication(ScreenShare)?.track;
    if (!(track instanceof LocalVideoTrack)) return null;
    const report = await track.getRTCStatsReport();
    return report ? readSample(report.values()) : null;
  }

  setVoiceVolume(userId: string, volume: number): void {
    this.#voiceVolumes.set(userId, volume);
    this.#room.remoteParticipants.get(userId)?.setVolume(volume, Microphone);
    this.#refresh();
  }

  setStreamVolume(userId: string, volume: number): void {
    this.#streamVolumes.set(userId, volume);
    this.#room.remoteParticipants.get(userId)?.setVolume(volume, ScreenShareAudio);
    this.#refresh();
  }

  /** Mostra a transmissão no elemento. O som dela só toca enquanto alguém assiste. */
  watch(userId: string, element: HTMLVideoElement): () => void {
    const person = this.#room.remoteParticipants.get(userId);
    const tracks = [ScreenShare, ScreenShareAudio].flatMap(
      (source) => person?.getTrackPublication(source)?.track ?? [],
    );
    for (const track of tracks) track.attach(element);
    return () => {
      for (const track of tracks) track.detach(element);
    };
  }

  async #publish(stream: MediaStream, { quality, mbps }: ShareOptions): Promise<void> {
    const [video] = stream.getVideoTracks();
    const [audio] = stream.getAudioTracks();
    if (!video) throw new Error('A captura não tem vídeo.');
    // Prioriza movimento, como um jogo exige, e não texto parado.
    video.contentHint = 'motion';
    const { localParticipant } = this.#room;
    await localParticipant.publishTrack(video, {
      source: ScreenShare,
      ...videoPublishOptions(quality, mbps),
    });
    if (!audio || !this.#capture) return;
    await localParticipant.publishTrack(audio, {
      source: ScreenShareAudio,
      audioPreset: AudioPresets.musicHighQualityStereo,
      forceStereo: true,
      dtx: false,
      red: false,
    });
  }

  #onSubscribed(track: RemoteTrack, person: RemoteParticipant): void {
    if (track.source === Microphone) {
      person.setVolume(this.#voiceVolumes.get(person.identity) ?? 1, Microphone);
      track.attach();
    } else if (track.source === ScreenShareAudio) {
      person.setVolume(this.#streamVolumes.get(person.identity) ?? 1, ScreenShareAudio);
    }
    this.#refresh();
  }

  #onShareLost(): void {
    this.stopSharing();
    this.options.onNotice('A transmissão terminou: a tela ou janela deixou de estar disponível.');
  }

  #onDisconnected(reason: DisconnectReason | undefined): void {
    const wasSharing = this.#capture !== undefined;
    this.#releaseCapture();
    this.#refresh();
    if (this.#stopped) return;
    if (wasSharing) this.options.onNotice('A conexão caiu e a transmissão foi encerrada.');
    if (reason === DisconnectReason.DUPLICATE_IDENTITY) {
      this.#micWanted = false;
      return this.#update({ connection: 'replaced', mic: 'off' });
    }
    void this.start();
  }

  #releaseCapture(): void {
    const stream = this.#capture;
    this.#capture = undefined;
    for (const track of stream?.getTracks() ?? []) track.stop();
    this.#update({ share: 'off', sharesAudio: false });
    void this.options.capture.captureEnded();
  }

  #refresh(): void {
    const { localParticipant, remoteParticipants } = this.#room;
    const people: Record<string, PersonMedia> = {};
    const streams: StreamInfo[] = [];
    for (const person of [localParticipant, ...remoteParticipants.values()]) {
      if (!person.identity) continue;
      people[person.identity] = {
        micOn: person.isMicrophoneEnabled,
        speaking: person.isSpeaking && person.isMicrophoneEnabled,
        voiceVolume: this.#voiceVolumes.get(person.identity) ?? 1,
      };
    }
    for (const person of remoteParticipants.values()) {
      const video = person.getTrackPublication(ScreenShare)?.track;
      if (!video) continue;
      const audio = person.getTrackPublication(ScreenShareAudio)?.track;
      streams.push({
        userId: person.identity,
        tracksKey: [video.sid, audio?.sid].join(' '),
        hasAudio: audio !== undefined,
        volume: this.#streamVolumes.get(person.identity) ?? 1,
      });
    }
    const isShared = localParticipant.getTrackPublication(ScreenShare) !== undefined;
    this.#update({
      people,
      streams,
      mic: localParticipant.isMicrophoneEnabled ? 'on' : 'off',
      ...(this.#capture && isShared && { share: 'live' as const }),
      sharesAudio: localParticipant.getTrackPublication(ScreenShareAudio) !== undefined,
    });
  }

  #update(change: Partial<MediaState>): void {
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }
}

function describeMicrophoneError(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotFoundError') return 'Nenhum microfone encontrado neste computador.';
  if (name === 'NotAllowedError') {
    return 'O sistema bloqueou o microfone. Libere o acesso nas configurações de privacidade.';
  }
  return 'Não foi possível usar o microfone. Veja se outro programa está com ele.';
}
