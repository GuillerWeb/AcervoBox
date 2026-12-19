import { TestBed } from '@angular/core/testing';
import {
  ANA,
  ANA_SESSION,
  FakeResponse,
  authError,
  provideFakeSupabase,
  storeAnaSession,
} from '../../../testing/supabase';
import { SESSION_KEY } from '../supabase/supabase';
import { AuthService } from './auth.service';

const FREE = { 'rpc/username_available': { body: true } };
const ACCOUNT = { username: 'Ana_1', email: ' Ana@Exemplo.com ', password: '12345678' };

function setup(responses: Record<string, FakeResponse>) {
  const fake = provideFakeSupabase({
    profiles: { body: null },
    logout: { body: {} },
    ...responses,
  });
  TestBed.configureTestingModule({ providers: [fake.provider] });
  return { ...fake, auth: TestBed.inject(AuthService) };
}

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('cadastra com nome e e-mail em minúsculas e já entra', async () => {
    const { auth, requests } = setup({ ...FREE, signup: { body: ANA_SESSION } });
    expect(await auth.signUp(ACCOUNT)).toBe('ok');
    const sent = requests.find((request) => request.path.endsWith('signup'))?.body;
    expect(sent).toMatchObject({ email: 'ana@exemplo.com', data: { username: 'ana_1' } });
    expect(auth.user()?.id).toBe(ANA.id);
  });

  it('não envia o cadastro se o nome já tem dono', async () => {
    const { auth, requests } = setup({ 'rpc/username_available': { body: false } });
    expect(await auth.signUp(ACCOUNT)).toBe('username-taken');
    expect(requests.some((request) => request.path.endsWith('signup'))).toBe(false);
  });

  it('recusa e-mail já cadastrado, com a confirmação desligada ou ligada', async () => {
    const { auth, responses } = setup({ ...FREE, signup: authError(422, 'user_already_exists') });
    expect(await auth.signUp(ACCOUNT)).toBe('email-taken');
    responses['signup'] = { body: { ...ANA, identities: [] } };
    expect(await auth.signUp(ACCOUNT)).toBe('email-taken');
    expect(auth.session()).toBeNull();
  });

  it('reconhece o nome pego por outra pessoa durante o envio', async () => {
    const { auth, responses } = setup({ ...FREE, signup: authError(500, 'unexpected_failure') });
    expect(await auth.signUp(ACCOUNT)).toBe('failed');
    let calls = 0;
    responses['rpc/username_available'] = {
      get body() {
        return ++calls === 1;
      },
    };
    expect(await auth.signUp(ACCOUNT)).toBe('username-taken');
  });

  it('entra pelo nome de usuário', async () => {
    const { auth, requests } = setup({
      'rpc/email_for_username': { body: ANA.email },
      token: { body: ANA_SESSION },
    });
    expect(await auth.signIn('Ana', '12345678', true)).toBe('ok');
    const sent = requests.find((request) => request.path.endsWith('token'))?.body;
    expect(sent).toMatchObject({ email: ANA.email });
  });

  it('dá a mesma resposta para usuário inexistente e senha errada', async () => {
    const { auth } = setup({
      'rpc/email_for_username': { body: null },
      token: authError(400, 'invalid_credentials'),
    });
    expect(await auth.signIn('ninguem', '12345678', true)).toBe('invalid');
    expect(await auth.signIn(ANA.email, 'errada', true)).toBe('invalid');
  });

  it('não confunde excesso de tentativas nem falha do servidor com senha errada', async () => {
    const { auth, responses } = setup({
      'rpc/email_for_username': { status: 400, body: { message: 'falha' } },
      token: authError(429, 'over_request_rate_limit'),
    });
    expect(await auth.signIn('ana', '12345678', true)).toBe('failed');
    expect(await auth.signIn(ANA.email, '12345678', true)).toBe('rate-limited');
    responses['token'] = authError(500, 'unexpected_failure');
    expect(await auth.signIn(ANA.email, '12345678', true)).toBe('failed');
  });

  it('guarda a sessão só na aba quando não é para manter conectado', async () => {
    const { auth } = setup({ token: { body: ANA_SESSION } });
    await auth.signIn(ANA.email, '12345678', false);
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('token-ana');
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    await auth.signIn(ANA.email, '12345678', true);
    expect(localStorage.getItem(SESSION_KEY)).toContain('token-ana');
  });

  it('recupera a sessão salva, carrega o perfil e apaga tudo ao sair', async () => {
    storeAnaSession();
    const { auth } = setup({ profiles: { body: [{ id: ANA.id, username: 'ana' }] } });
    await auth.ready;
    await vi.waitFor(() => {
      TestBed.tick();
      expect(auth.profile()?.username).toBe('ana');
    });
    await auth.signOut();
    TestBed.tick();
    expect(auth.session()).toBeNull();
    expect(auth.profile()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
