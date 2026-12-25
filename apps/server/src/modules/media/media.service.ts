import type { FastifyBaseLogger } from 'fastify';
import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
  TwirpError,
  WebhookReceiver,
} from 'livekit-server-sdk';
import type { Env } from '../../config/env.js';

export type MediaConfig = Pick<Env, 'LIVEKIT_URL' | 'LIVEKIT_API_KEY' | 'LIVEKIT_API_SECRET'>;

/** Só vale para conectar. Depois disso, o LiveKit renova o acesso de quem está conectado. */
const TOKEN_SECONDS = 120;

/**
 * Autoriza e revoga a mídia das salas. O segredo do LiveKit nunca sai daqui.
 * No LiveKit, a sala leva o id da sala e cada pessoa, o id da conta.
 */
export class MediaService {
  readonly #api: RoomServiceClient;
  readonly #webhooks: WebhookReceiver;

  constructor(
    private readonly config: MediaConfig,
    private readonly log: FastifyBaseLogger,
  ) {
    const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = config;
    this.#api = new RoomServiceClient(
      LIVEKIT_URL.replace(/^ws/, 'http'),
      LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET,
      { requestTimeout: 5 },
    );
    this.#webhooks = new WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET);
  }

  /** Quem chama precisa ter conferido que a pessoa está na sala. */
  createToken(userId: string, roomId: string): Promise<string> {
    const token = new AccessToken(this.config.LIVEKIT_API_KEY, this.config.LIVEKIT_API_SECRET, {
      identity: userId,
      ttl: TOKEN_SECONDS,
    });
    token.addGrant({
      roomJoin: true,
      room: roomId,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: [
        TrackSource.MICROPHONE,
        TrackSource.SCREEN_SHARE,
        TrackSource.SCREEN_SHARE_AUDIO,
      ],
      canPublishData: false,
    });
    return token.toJwt();
  }

  /** Corta voz e transmissão de quem saiu. Não segura nem impede a saída da sala. */
  removeParticipant(userId: string, roomId: string): void {
    this.#run(this.#api.removeParticipant(roomId, userId), 'falha ao tirar pessoa da mídia');
  }

  closeRoom(roomId: string): void {
    this.#run(this.#api.deleteRoom(roomId), 'falha ao encerrar a mídia da sala');
  }

  /** Confere a assinatura do LiveKit. Lança erro se o aviso não for autêntico. */
  readWebhook(body: string, authorization: string | undefined) {
    return this.#webhooks.receive(body, authorization);
  }

  #run(task: Promise<void>, message: string): void {
    task.catch((error: unknown) => {
      // Normal quando a pessoa nunca chegou a conectar.
      if (error instanceof TwirpError && error.code === 'not_found') return;
      this.log.error({ err: error }, message);
    });
  }
}
