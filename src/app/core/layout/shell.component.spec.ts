import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ANA, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { appConfig } from '../../app.config';
import { ShellComponent } from './shell.component';

describe('ShellComponent', () => {
  beforeEach(() => {
    sessionStorage.clear();
    storeAnaSession();
    TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        ...appConfig.providers,
        provideFakeSupabase({
          profiles: { body: [{ id: ANA.id, username: 'ana' }] },
          user_stats: { body: [] },
          friendships: { body: [] },
          collection_entries: { body: [] },
          logout: { body: {} },
        }).provider,
      ],
    });
  });

  it('marca no menu a página atual', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    await TestBed.inject(Router).navigateByUrl('/amigos');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('nav [aria-current=page]')?.textContent).toContain('Amigos');
  });

  it('mostra quem entrou e volta para a tela de entrar ao sair', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/amigos');
    const fixture = TestBed.createComponent(ShellComponent);
    const element = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => expect(element.querySelector('.username')?.textContent).toBe('ana'));
    element.querySelector<HTMLButtonElement>('.account button')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/entrar'));
  });

  it('mostra a atribuição exigida pelo TMDB', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('footer')?.textContent).toContain('API do TMDB');
  });

  it('usa o português do Brasil como idioma', () => {
    expect(TestBed.inject(LOCALE_ID)).toBe('pt-BR');
  });
});
