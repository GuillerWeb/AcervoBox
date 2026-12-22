import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { authGuard, guestGuard, returnUrl } from './auth.guard';

async function open(url: string): Promise<string> {
  TestBed.configureTestingModule({
    providers: [
      provideFakeSupabase({ profiles: { body: null } }).provider,
      provideRouter([
        { path: 'entrar', canActivate: [guestGuard], children: [] },
        { path: 'acervo', canActivate: [authGuard], children: [] },
        { path: 'amigos', canActivate: [authGuard], children: [] },
      ]),
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  return decodeURIComponent(router.url);
}

describe('guardas de rota', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('manda o visitante entrar e guarda a página pedida', async () => {
    expect(await open('/amigos')).toBe('/entrar?voltar=/amigos');
  });

  it('não guarda a página inicial', async () => {
    expect(await open('/acervo')).toBe('/entrar');
  });

  it('deixa passar quem entrou', async () => {
    storeAnaSession();
    expect(await open('/amigos')).toBe('/amigos');
  });

  it('tira da tela de entrar quem já entrou', async () => {
    storeAnaSession();
    expect(await open('/entrar?voltar=/amigos')).toBe('/amigos');
  });

  it('só volta para páginas do próprio site', () => {
    expect(returnUrl('/amigos')).toBe('/amigos');
    for (const url of [null, '', 'https://outro.com', '//outro.com', '/\\outro.com']) {
      expect(returnUrl(url)).toBe('/acervo');
    }
  });
});
