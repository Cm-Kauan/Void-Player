import { randomUUID } from 'node:crypto';
import type { AuthResult, LoginInput, Me, RegisterInput } from '@vortex/contracts';
import { isUniqueViolation } from '../../db/prisma-errors.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../http/app-error.js';
import { meSelect, toMe } from '../users/user-view.js';
import { hashPassword, verifyPassword } from './passwords.js';
import {
  ACCESS_TOKEN_SECONDS,
  createSecret,
  hashToken,
  type AccessTokens,
  type Identity,
} from './tokens.js';

const SESSION_DAYS = 30;
/** Tolera a repetição do token anterior quando a resposta da troca se perde na rede. */
const REUSE_GRACE_MS = 30_000;

const sessionExpiry = () => new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

export class AuthService {
  constructor(
    private readonly db: PrismaClient,
    private readonly tokens: AccessTokens,
    /** Avisado quando uma sessão termina, para derrubar as conexões dela. */
    private readonly onSessionEnded: (sessionId: string) => void,
  ) {}

  async register({ password, ...profile }: RegisterInput): Promise<AuthResult> {
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.db.user.create({
        data: { ...profile, passwordHash },
        select: meSelect,
      });
      return await this.#openSession(user);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const emailTaken = await this.db.user.count({ where: { email: profile.email } });
      throw new AppError(emailTaken > 0 ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN');
    }
  }

  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const user = await this.db.user.findUnique({
      where: { email },
      select: { ...meSelect, passwordHash: true },
    });
    const matches = await verifyPassword(user?.passwordHash, password);
    if (!user || !matches) throw new AppError('INVALID_CREDENTIALS');
    return this.#openSession(user);
  }

  /** Troca o token de renovação. Reutilizar um token antigo encerra a sessão. */
  async refresh(refreshToken: string): Promise<AuthResult> {
    const session = await this.#findSession(refreshToken);
    if (!session) throw new AppError('SESSION_EXPIRED');
    const presented = hashToken(refreshToken);
    const now = Date.now();

    if (session.expiresAt.getTime() <= now) {
      await this.#endSession(session.id);
      throw new AppError('SESSION_EXPIRED');
    }
    if (presented !== session.tokenHash) {
      const isRetry =
        presented === session.previousHash && now - session.rotatedAt.getTime() < REUSE_GRACE_MS;
      if (!isRetry) {
        await this.#endSession(session.id);
        throw new AppError('SESSION_EXPIRED');
      }
    }

    const next = `${session.id}.${createSecret()}`;
    // A condição evita que duas trocas simultâneas sobrescrevam uma à outra.
    const { count } = await this.db.session.updateMany({
      where: { id: session.id, tokenHash: session.tokenHash },
      data: {
        tokenHash: hashToken(next),
        previousHash: presented,
        rotatedAt: new Date(),
        expiresAt: sessionExpiry(),
      },
    });
    if (count === 0) return this.refresh(refreshToken);
    return this.#result(session.user, session.id, next);
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.#findSession(refreshToken);
    const presented = hashToken(refreshToken);
    if (session && (presented === session.tokenHash || presented === session.previousHash)) {
      await this.#endSession(session.id);
    }
  }

  /** Confere o token e se a sessão ainda existe: sair da conta vale na hora. */
  async authenticate(accessToken: string): Promise<Identity> {
    const identity = await this.tokens.verify(accessToken);
    const active = await this.db.session.count({
      where: { id: identity.sessionId, userId: identity.userId, expiresAt: { gt: new Date() } },
    });
    if (active === 0) throw new AppError('UNAUTHENTICATED');
    return identity;
  }

  async #openSession(user: Me): Promise<AuthResult> {
    const id = randomUUID();
    const refreshToken = `${id}.${createSecret()}`;
    await this.db.session.deleteMany({
      where: { userId: user.id, expiresAt: { lte: new Date() } },
    });
    await this.db.session.create({
      data: {
        id,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: sessionExpiry(),
      },
    });
    return this.#result(user, id, refreshToken);
  }

  async #result(user: Me, sessionId: string, refreshToken: string): Promise<AuthResult> {
    return {
      user: toMe(user),
      accessToken: await this.tokens.sign({ userId: user.id, sessionId }),
      accessTokenExpiresIn: ACCESS_TOKEN_SECONDS,
      refreshToken,
    };
  }

  #findSession(refreshToken: string) {
    const [id = ''] = refreshToken.split('.');
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return null;
    return this.db.session.findUnique({ where: { id }, include: { user: { select: meSelect } } });
  }

  async #endSession(id: string): Promise<void> {
    await this.db.session.deleteMany({ where: { id } });
    this.onSessionEnded(id);
  }
}
