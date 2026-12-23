import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { polyfillDialog } from '../../../testing/dialog';
import { DOM_CASMURRO_ROW } from '../../../testing/entries';
import {
  FakeRequest,
  FakeResponse,
  provideFakeSupabase,
  storeAnaSession,
} from '../../../testing/supabase';
import { CollectionPageComponent } from './collection-page.component';

const FILM_ROW = {
  ...DOM_CASMURRO_ROW,
  id: 'entrada-2',
  status: 'quero',
  finished_on: null,
  rating: null,
  opinion: null,
  created_at: '2026-12-01T10:00:00Z',
  item: {
    ...DOM_CASMURRO_ROW.item,
    source: 'tmdb',
    external_id: '1',
    type: 'film',
    title: 'Bacurau',
  },
};

async function open(database: Record<string, FakeResponse>) {
  localStorage.clear();
  storeAnaSession();
  const fake = provideFakeSupabase({
    profiles: { body: [] },
    user_stats: { body: null },
    user_items_per_year: { body: [] },
    user_rating_distribution: { body: [] },
    ...database,
  });
  TestBed.configureTestingModule({
    providers: [provideRouter([]), fake.provider, { provide: LOCALE_ID, useValue: 'pt-BR' }],
  });
  const fixture = TestBed.createComponent(CollectionPageComponent);
  const page = fixture.nativeElement as HTMLElement;
  const text = () => page.textContent ?? '';
  return { fixture, page, text, requests: fake.requests };
}

describe('CollectionPageComponent', () => {
  beforeAll(() => {
    registerLocaleData(localePt);
    polyfillDialog();
  });

  it('acervo vazio leva para a busca', async () => {
    const { page, text } = await open({ 'GET collection_entries': { body: [] } });
    await vi.waitFor(() => expect(text()).toContain('Seu acervo está vazio'));
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/buscar');
    expect(page.querySelector('app-shelf')).toBeNull();
  });

  it('exporta o acervo inteiro em CSV, mesmo com filtro', async () => {
    const { page, fixture, text } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW, FILM_ROW] },
    });
    await vi.waitFor(() => expect(page.querySelectorAll('ol li')).toHaveLength(2));
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:acervo';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    page.querySelector<HTMLInputElement>('fieldset input[value="film"]')!.click();
    await fixture.whenStable();
    page.querySelector<HTMLButtonElement>('.export')!.click();
    await fixture.whenStable();

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toMatch(/^acervobox-.+-\d{4}-\d{2}-\d{2}\.csv$/);
    const csv = await blobs[0].text();
    expect(csv).toContain('Livro;Dom Casmurro');
    expect(csv).toContain('Filme;Bacurau');
    expect(text()).toContain(`O arquivo ${link.download} foi baixado.`);
    click.mockRestore();
  });

  it('mostra o acervo real e filtra por situação', async () => {
    const { page, text, fixture } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW, FILM_ROW] },
    });
    await vi.waitFor(() => expect(page.querySelectorAll('ol li')).toHaveLength(2));
    expect(text()).toContain('1 livro e 1 filme');
    expect(page.querySelector('app-entry-card h2')?.textContent).toBe('Dom Casmurro');
    expect(page.querySelector('app-entry-card .genres')?.textContent).toBe('Ficção');
    expect(page.querySelector('ol')?.textContent).toContain('Quero ver');

    const status = page.querySelector<HTMLSelectElement>('.filters select')!;
    status.value = 'none';
    status.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('Nada no acervo com esses filtros.');
    page.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('edita pela ficha e remove depois de confirmar', async () => {
    const { page, text, fixture, requests } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
      'PATCH collection_entries': { body: { ...DOM_CASMURRO_ROW, opinion: 'Quarta leitura.' } },
      'DELETE collection_entries': { status: 204, body: null },
    });
    await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('dialog')).not.toBeNull());
    await fixture.whenStable();

    const opinion = page.querySelector<HTMLTextAreaElement>('#entry-opinion')!;
    expect(opinion.value).toBe('Terceira leitura.');
    expect(page.querySelector('#entry-finished')).toHaveProperty('value', '2026-11-12');
    opinion.value = 'Quarta leitura.';
    opinion.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(text()).toContain('15 de 500 caracteres');
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await vi.waitFor(() => expect(page.querySelector('dialog')).toBeNull());
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      opinion: 'Quarta leitura.',
      rating: 4.5,
    });
    await vi.waitFor(() => expect(text()).toContain('Quarta leitura.'));

    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('dialog .remove')).not.toBeNull());
    const remove = page.querySelector<HTMLButtonElement>('dialog .remove')!;
    remove.click();
    await fixture.whenStable();
    expect(remove.textContent).toContain('Confirmar remoção');
    expect(requests.some((r) => r.method === 'DELETE')).toBe(false);
    remove.click();
    await vi.waitFor(() => expect(text()).toContain('Seu acervo está vazio'));
    expect(text()).toContain('Dom Casmurro saiu do seu acervo.');
  });

  it('não aceita data de término depois de hoje', async () => {
    const { page, fixture, requests } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
    });
    await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('#entry-finished')).not.toBeNull());
    const date = page.querySelector<HTMLInputElement>('#entry-finished')!;
    date.value = '2999-01-01';
    date.dispatchEvent(new Event('input'));
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await fixture.whenStable();
    expect(page.querySelector('#entry-finished-error')?.textContent).toContain('depois de hoje');
    expect(date.getAttribute('aria-invalid')).toBe('true');
    expect(requests.some((r) => r.method === 'PATCH')).toBe(false);
  });

  describe('acervo de outra pessoa', () => {
    const profiles = ({ search }: FakeRequest) => {
      if (search.get('id') === 'eq.id-ana') return [{ id: 'id-ana', username: 'ana' }];
      if (search.get('username') === 'eq.bia') {
        return [{ id: 'id-bia', username: 'bia', created_at: '2026-11-20T10:00:00Z' }];
      }
      return [];
    };

    async function openFriend(username: string, entries: unknown[], friends = true) {
      const pairs = friends ? [{ user_id: 'id-ana', friend_id: 'id-bia' }] : [];
      const opened = await open({
        profiles: { body: profiles },
        'GET friendships': { body: () => pairs },
        'POST friendships': {
          status: 201,
          body: () => {
            pairs.push({ user_id: 'id-ana', friend_id: 'id-bia' });
            return null;
          },
        },
        'DELETE friendships': {
          status: 204,
          body: () => {
            pairs.length = 0;
            return null;
          },
        },
        'GET collection_entries': {
          body: ({ search }: FakeRequest) => (search.get('user_id') === 'eq.id-bia' ? entries : []),
        },
      });
      opened.fixture.componentRef.setInput('username', username);
      return opened;
    }

    it('mostra o acervo só para ler', async () => {
      const { page, text, requests } = await openFriend('bia', [DOM_CASMURRO_ROW]);
      await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
      expect(page.querySelector('h1')?.textContent).toBe('Acervo de bia');
      expect(page.querySelector('.back')?.getAttribute('href')).toBe('/amigos');
      expect(text()).toContain('Terceira leitura.');
      expect(page.querySelector('app-entry-card .foot button')).toBeNull();
      expect(page.querySelector('.export')).toBeNull();
      expect(requests.some((r) => r.search.get('user_id') === 'eq.id-bia')).toBe(true);
    });

    it('fecha o acervo de quem não é amigo e abre depois de adicionar', async () => {
      const { page, text, fixture, requests } = await openFriend('bia', [DOM_CASMURRO_ROW], false);
      await vi.waitFor(() => expect(text()).toContain('Você e bia ainda não são amigos.'));
      expect(requests.some((r) => r.search.get('user_id') === 'eq.id-bia')).toBe(false);
      expect(page.querySelector('app-shelf')).toBeNull();

      page.querySelector<HTMLButtonElement>('.state app-confirm-button button')!.click();
      await fixture.whenStable();
      page.querySelector<HTMLButtonElement>('.state .yes')!.click();
      await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
      expect(text()).toContain('bia entrou na sua lista de amigos.');

      page.querySelector<HTMLButtonElement>('.unfriend button')!.click();
      await fixture.whenStable();
      expect(text()).toContain('Desfazer a amizade com bia?');
      page.querySelector<HTMLButtonElement>('.unfriend .yes')!.click();
      await vi.waitFor(() => expect(text()).toContain('Você e bia ainda não são amigos.'));
      expect(page.querySelector('app-entry-card')).toBeNull();
    });

    it('avisa quando a pessoa ainda não guardou nada', async () => {
      const { text } = await openFriend('bia', []);
      await vi.waitFor(() =>
        expect(text()).toContain('bia ainda não guardou nenhum livro nem filme.'),
      );
      expect(text()).not.toContain('Seu acervo está vazio');
    });

    it('avisa quando ninguém usa o nome', async () => {
      const { text } = await openFriend('ninguem', []);
      await vi.waitFor(() => expect(text()).toContain('Ninguém usa o nome ninguem no AcervoBox.'));
      expect(text()).toContain('Nome não encontrado');
    });

    it('o próprio nome abre o acervo editável', async () => {
      const opened = await open({
        profiles: { body: profiles },
        'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
      });
      opened.fixture.componentRef.setInput('username', 'ana');
      await vi.waitFor(() =>
        expect(opened.page.querySelector('app-entry-card .foot button')).not.toBeNull(),
      );
      expect(opened.page.querySelector('h1')?.textContent).toBe('Meu acervo');
    });
  });
});
