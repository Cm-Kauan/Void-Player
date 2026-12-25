import {
  authResultSchema,
  type AuthResult,
  type LoginInput,
  type Me,
  type RegisterInput,
} from '@vortex/contracts';
import type { z } from 'zod';
import { ApiRequestError, sendRequest, type RequestOptions } from '../api/http';

export type SessionState =
  | { status: 'loading' }
  /** Há uma sessão guardada, mas o servidor não respondeu. */
  | { status: 'unreachable' }
  | { status: 'signed-out'; expired: boolean }
  | { status: 'signed-in'; user: Me };

/** Onde o token de renovação sobrevive entre execuções. */
export interface SessionStorage {
  loadSession(): Promise<string | null>;
  saveSession(refreshToken: string): Promise<void>;
  clearSession(): Promise<void>;
}

const RENEW_BEFORE_MS = 30_000;

/** Guarda os tokens em memória, renova quando preciso e autentica as chamadas à API. */
export class Session {
  #state: SessionState = { status: 'loading' };
  #access: { token: string; expiresAt: number } | undefined;
  #refreshToken: string | undefined;
  #refreshing: Promise<string> | undefined;
  readonly #listeners = new Set<() => void>();

  constructor(private readonly storage: SessionStorage) {}

  readonly getState = (): SessionState => this.#state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Retoma a sessão guardada, se existir. */
  async start(): Promise<void> {
    this.#setState({ status: 'loading' });
    this.#refreshToken ??= (await this.storage.loadSession()) ?? undefined;
    if (!this.#refreshToken) return this.#setState({ status: 'signed-out', expired: false });
    try {
      await this.#refresh();
    } catch {
      // Sessão recusada já virou "signed-out"; o resto é falha de rede ou do servidor.
      if (this.#refreshToken) this.#setState({ status: 'unreachable' });
    }
  }

  async login(input: LoginInput): Promise<void> {
    await this.#open(await sendRequest('/auth/login', { method: 'POST', body: input }));
  }

  async register(input: RegisterInput): Promise<void> {
    await this.#open(await sendRequest('/auth/register', { method: 'POST', body: input }));
  }

  async logout(): Promise<void> {
    const refreshToken = this.#refreshToken;
    await this.#end(false);
    if (!refreshToken) return;
    // Sai do app mesmo sem rede; nesse caso, a sessão no servidor expira sozinha.
    await sendRequest('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(
      () => undefined,
    );
  }

  updateUser(user: Me): void {
    if (this.#state.status === 'signed-in') this.#setState({ status: 'signed-in', user });
  }

  async getAccessToken(): Promise<string> {
    if (this.#access && this.#access.expiresAt - RENEW_BEFORE_MS > Date.now()) {
      return this.#access.token;
    }
    return this.#refresh();
  }

  /** Chama a API com o token atual e repete uma vez se ele tiver sido recusado. */
  async request<T extends z.ZodType>(
    path: string,
    schema: T,
    options?: RequestOptions,
  ): Promise<z.output<T>> {
    const token = await this.getAccessToken();
    let body: unknown;
    try {
      body = await sendRequest(path, options, token);
    } catch (error) {
      if (!(error instanceof ApiRequestError && error.code === 'UNAUTHENTICATED')) throw error;
      if (this.#access?.token === token) this.#access = undefined;
      body = await sendRequest(path, options, await this.getAccessToken());
    }
    const result = schema.safeParse(body);
    if (result.success) return result.data;
    throw new ApiRequestError('UNEXPECTED', 'O servidor enviou uma resposta inesperada.');
  }

  /** Várias chamadas podem pedir a renovação juntas; só uma vai ao servidor. */
  #refresh(): Promise<string> {
    this.#refreshing ??= this.#renew().finally(() => {
      this.#refreshing = undefined;
    });
    return this.#refreshing;
  }

  async #renew(): Promise<string> {
    const refreshToken = this.#refreshToken;
    if (!refreshToken) throw new ApiRequestError('SESSION_EXPIRED', 'Entre novamente.');
    try {
      const body = await sendRequest('/auth/refresh', { method: 'POST', body: { refreshToken } });
      // A pessoa pode ter saído da conta enquanto a resposta vinha.
      if (this.#refreshToken !== refreshToken) {
        throw new ApiRequestError('SESSION_EXPIRED', 'Entre novamente.');
      }
      return (await this.#open(body)).accessToken;
    } catch (error) {
      const isRefused = error instanceof ApiRequestError && error.code === 'SESSION_EXPIRED';
      if (isRefused && this.#refreshToken === refreshToken) await this.#end(true);
      throw error;
    }
  }

  async #open(body: unknown): Promise<AuthResult> {
    const result = authResultSchema.parse(body);
    this.#refreshToken = result.refreshToken;
    this.#access = {
      token: result.accessToken,
      expiresAt: Date.now() + result.accessTokenExpiresIn * 1000,
    };
    // Falhar ao gravar não impede o uso: só exigirá novo login ao reabrir.
    await this.storage.saveSession(result.refreshToken).catch(() => undefined);
    this.#setState({ status: 'signed-in', user: result.user });
    return result;
  }

  async #end(expired: boolean): Promise<void> {
    this.#access = undefined;
    this.#refreshToken = undefined;
    this.#setState({ status: 'signed-out', expired });
    await this.storage.clearSession().catch(() => undefined);
  }

  #setState(state: SessionState): void {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }
}
