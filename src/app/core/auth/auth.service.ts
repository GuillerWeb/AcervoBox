import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthError, Session } from '@supabase/supabase-js';
import { SessionStorage } from '../supabase/session-storage';
import { SESSION_KEY, SUPABASE } from '../supabase/supabase';

export interface Profile {
  id: string;
  username: string;
}

export interface NewAccount {
  username: string;
  email: string;
  password: string;
}

export type SignInResult = 'ok' | 'invalid' | 'rate-limited' | 'failed';
export type SignUpResult =
  | 'ok'
  | 'username-taken'
  | 'email-taken'
  | 'email-invalid'
  | 'weak-password'
  | 'confirm-email'
  | 'rate-limited'
  | 'failed';
export type ResetRequestResult = 'ok' | 'rate-limited' | 'failed';
export type NewPasswordResult = 'ok' | 'expired' | 'same-password' | 'weak-password' | 'failed';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE);
  private readonly storage = inject(SessionStorage);

  private readonly currentSession = signal<Session | null>(null);
  private readonly currentProfile = signal<Profile | null>(null);
  /** Código de recuperação já trocado por uma sessão, para tentar outra senha sem gastá-lo de novo. */
  private verifiedRecovery = '';
  private readonly userId = computed(() => this.currentSession()?.user.id);

  readonly session = this.currentSession.asReadonly();
  readonly user = computed(() => this.currentSession()?.user ?? null);
  readonly profile = this.currentProfile.asReadonly();

  /** Resolve quando a sessão salva já foi lida. As guardas de rota esperam por ela. */
  readonly ready: Promise<void>;

  constructor() {
    this.supabase.auth.onAuthStateChange((_event, session) => {
      if (this.isFromThisTab(session)) this.currentSession.set(session);
    });
    this.ready = this.supabase.auth.getSession().then(({ data }) => {
      this.currentSession.set(data.session);
    });

    effect((onCleanup) => {
      const id = this.userId();
      let current = true;
      onCleanup(() => (current = false));
      this.currentProfile.set(null);
      if (!id) return;
      void this.loadProfile(id).then((profile) => {
        if (current) this.currentProfile.set(profile);
      });
    });
  }

  /** `null` quando não foi possível consultar. */
  async isUsernameAvailable(username: string): Promise<boolean | null> {
    const { data, error } = await this.supabase.rpc('username_available', {
      p_username: username,
    });
    return error ? null : data;
  }

  async signUp(account: NewAccount): Promise<SignUpResult> {
    const username = account.username.toLowerCase();
    const available = await this.isUsernameAvailable(username);
    if (available === null) return 'failed';
    if (!available) return 'username-taken';

    this.storage.remember(true);
    const { data, error } = await this.supabase.auth.signUp({
      email: account.email.trim().toLowerCase(),
      password: account.password,
      options: { data: { username } },
    });
    if (error) return this.signUpError(error, username);
    // Com a confirmação de e-mail ligada, o Supabase não acusa o e-mail repetido:
    // devolve um usuário sem identidades.
    if (data.user?.identities?.length === 0) return 'email-taken';
    if (!data.session) return 'confirm-email';
    this.currentSession.set(data.session);
    return 'ok';
  }

  /** `invalid` não diz se o erro foi no usuário ou na senha. */
  async signIn(login: string, password: string, keepSignedIn: boolean): Promise<SignInResult> {
    let email = login.trim().toLowerCase();
    if (!email.includes('@')) {
      const { data, error } = await this.supabase.rpc('email_for_username', { p_username: email });
      if (error) return 'failed';
      if (!data) return 'invalid';
      email = data;
    }

    this.storage.remember(keepSignedIn);
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.code === 'invalid_credentials') return 'invalid';
      return error.status === 429 ? 'rate-limited' : 'failed';
    }
    this.currentSession.set(data.session);
    return 'ok';
  }

  /**
   * Pede o link para criar uma senha nova. `ok` não diz se a conta existe: o Supabase
   * responde igual para qualquer e-mail, e um nome de usuário desconhecido segue a regra.
   */
  async requestPasswordReset(login: string): Promise<ResetRequestResult> {
    let email = login.trim().toLowerCase();
    if (!email.includes('@')) {
      const { data, error } = await this.supabase.rpc('email_for_username', { p_username: email });
      if (error) return 'failed';
      if (!data) return 'ok';
      email = data;
    }
    const { error } = await this.supabase.auth.resetPasswordForEmail(email);
    if (!error) return 'ok';
    return error.status === 429 ? 'rate-limited' : 'failed';
  }

  /**
   * Troca a senha com o código do link do e-mail e deixa a pessoa conectada nesta aba.
   * O código só é gasto aqui, no envio, e não quando a página abre: assim um leitor de
   * e-mail que visita os links antes da pessoa não o invalida.
   */
  async setNewPassword(tokenHash: string, password: string): Promise<NewPasswordResult> {
    if (this.verifiedRecovery !== tokenHash || !this.currentSession()) {
      this.storage.remember(false);
      const verified = await this.supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'recovery',
      });
      if (verified.error) {
        const { code, status } = verified.error;
        return code === 'otp_expired' || status === 403 ? 'expired' : 'failed';
      }
      this.verifiedRecovery = tokenHash;
      this.currentSession.set(verified.data.session);
    }
    const { error } = await this.supabase.auth.updateUser({ password });
    if (!error) return 'ok';
    if (error.code === 'same_password') return 'same-password';
    return error.code === 'weak_password' ? 'weak-password' : 'failed';
  }

  /** Sai só deste aparelho. Funciona mesmo sem conexão. */
  async signOut(): Promise<void> {
    await this.supabase.auth.signOut({ scope: 'local' });
    this.currentSession.set(null);
  }

  private async signUpError(error: AuthError, username: string): Promise<SignUpResult> {
    switch (error.code) {
      case 'user_already_exists':
      case 'email_exists':
        return 'email-taken';
      case 'email_address_invalid':
        return 'email-invalid';
      case 'weak_password':
        return 'weak-password';
    }
    if (error.status === 429) return 'rate-limited';
    // Se alguém pegou o nome entre a consulta e o envio, o banco recusa o cadastro
    // com um erro genérico. Uma nova consulta mostra se foi esse o caso.
    return (await this.isUsernameAvailable(username)) === false ? 'username-taken' : 'failed';
  }

  private async loadProfile(id: string): Promise<Profile | null> {
    const { data } = await this.supabase
      .from('profiles')
      .select('id, username')
      .eq('id', id)
      .maybeSingle();
    return data;
  }

  /**
   * O Supabase avisa todas as abas sobre entradas e saídas. Uma aba com sessão temporária
   * tem a própria conta, então só vale o aviso que bate com o que esta aba guardou.
   */
  private isFromThisTab(session: Session | null): boolean {
    const stored = this.storage.getItem(SESSION_KEY);
    return session ? !!stored?.includes(session.access_token) : !stored;
  }
}
