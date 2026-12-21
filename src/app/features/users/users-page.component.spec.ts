import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ANA, FakeRequest, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { UsersPageComponent } from './users-page.component';

const BIA = { id: 'id-bia', username: 'bia', created_at: '2026-11-20T10:00:00Z' };
const BIANCA = { id: 'id-bianca', username: 'bianca', created_at: '2026-12-01T10:00:00Z' };

function open(friends: { user_id: string; friend_id: string }[]) {
  localStorage.clear();
  storeAnaSession();
  const pairs = [...friends];
  const fake = provideFakeSupabase({
    // Busca por nome devolve quem contém "bia"; a lista de amigos pede por id.
    profiles: {
      body: ({ search }: FakeRequest) => {
        if (search.has('username')) return [BIA, BIANCA];
        const ids = search.get('id') ?? '';
        return [BIA, BIANCA].filter((person) => ids.includes(person.id));
      },
    },
    'GET friendships': { body: () => pairs },
    'POST friendships': {
      status: 201,
      body: ({ body }: FakeRequest) => {
        pairs.push({ user_id: ANA.id, friend_id: String(body['friend_id']) });
        return null;
      },
    },
    user_stats: { body: [{ user_id: 'id-bia', total_books: 2, total_films: 1 }] },
    collection_entries: {
      body: [{ user_id: 'id-bia', item: { type: 'film', title: 'Bacurau' } }],
    },
  });
  TestBed.configureTestingModule({
    providers: [provideRouter([]), fake.provider, { provide: LOCALE_ID, useValue: 'pt-BR' }],
  });
  const fixture = TestBed.createComponent(UsersPageComponent);
  const page = fixture.nativeElement as HTMLElement;
  return { fixture, page, requests: fake.requests };
}

describe('UsersPageComponent', () => {
  beforeAll(() => registerLocaleData(localePt));

  it('mostra só os amigos, sem quem entrou', async () => {
    const { page } = open([{ user_id: ANA.id, friend_id: 'id-bia' }]);
    await vi.waitFor(() => expect(page.querySelectorAll('.friends li')).toHaveLength(1));
    const link = page.querySelector('.friends a')!;
    expect(link.textContent).toContain('bia');
    expect(link.textContent).toContain('2 livros e 1 filme no acervo.');
    expect(link.textContent).toContain('Desde novembro de 2026');
    expect(link.textContent).not.toContain('você');
    expect(link.getAttribute('href')).toBe('/u/bia');
    expect(link.querySelectorAll('.spine')).toHaveLength(1);
  });

  it('procura pelo nome e adiciona depois de confirmar', async () => {
    const { page, fixture, requests } = open([]);
    await vi.waitFor(() => expect(page.textContent).toContain('Você ainda não adicionou ninguém.'));

    page.querySelector<HTMLInputElement>('#find-name')!.value = 'Bia';
    page.querySelector<HTMLFormElement>('form')!.requestSubmit();
    await vi.waitFor(() => expect(page.querySelectorAll('.results li')).toHaveLength(2));
    expect(
      [...requests]
        .reverse()
        .find((r) => r.search.has('username'))
        ?.search.get('username'),
    ).toBe('ilike.%bia%');

    const first = page.querySelector('.results li')!;
    first.querySelector<HTMLButtonElement>('app-confirm-button button')!.click();
    await fixture.whenStable();
    expect(first.textContent).toContain('Adicionar bia aos seus amigos?');
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
    first.querySelector<HTMLButtonElement>('.yes')!.click();

    await vi.waitFor(() => expect(page.querySelectorAll('.friends li')).toHaveLength(1));
    expect(page.querySelector('.results li a')?.textContent).toContain('Ver acervo');
    expect(page.textContent).toContain('bia entrou na sua lista de amigos.');
  });

  it('avisa quando ninguém tem o nome procurado', async () => {
    localStorage.clear();
    storeAnaSession();
    const fake = provideFakeSupabase({ profiles: { body: [] }, friendships: { body: [] } });
    TestBed.configureTestingModule({ providers: [provideRouter([]), fake.provider] });
    const fixture = TestBed.createComponent(UsersPageComponent);
    const page = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    page.querySelector<HTMLInputElement>('#find-name')!.value = 'zeca';
    page.querySelector<HTMLFormElement>('form')!.requestSubmit();
    await vi.waitFor(() =>
      expect(page.textContent).toContain('Ninguém com “zeca” no nome de usuário.'),
    );
  });
});
