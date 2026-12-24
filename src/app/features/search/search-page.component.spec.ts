import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { polyfillDialog } from '../../../testing/dialog';
import { DOM_CASMURRO_ROW } from '../../../testing/entries';
import { FakeResponse, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { SearchPage } from '../../shared/models/search-result';
import { SearchPageComponent } from './search-page.component';

const BOOKS: SearchPage = {
  source: 'open_library',
  page: 1,
  hasMore: true,
  results: [
    {
      type: 'book',
      source: 'open_library',
      externalId: 'OL1W',
      title: 'Dom Casmurro',
      originalTitle: null,
      creators: ['Machado de Assis'],
      year: 1899,
      coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
      genres: [],
    },
  ],
};

/** O jsdom não tem `IntersectionObserver`: aqui o teste decide quando uma faixa aparece. */
const observed = new Map<Element, () => void>();
class FakeIntersectionObserver {
  constructor(private readonly notify: (entries: object[]) => void) {}
  observe(target: Element): void {
    observed.set(target, () => this.notify([{ target, isIntersecting: true }]));
  }
  unobserve(target: Element): void {
    observed.delete(target);
  }
  disconnect(): void {
    // Nada a soltar no teste.
  }
}

/** Rola a página até a faixa. */
const reveal = (page: HTMLElement, id: string) => {
  const section = page.querySelector(`#${id}`)!.closest('section')!;
  [...observed].filter(([target]) => section.contains(target)).forEach(([, show]) => show());
};

async function open(
  url: string,
  reply: (path: string) => Response,
  database: Record<string, FakeResponse> = {},
) {
  const fetchMock = vi.fn(async (input: string) => {
    return reply(input);
  });
  observed.clear();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  Element.prototype.scrollIntoView = () => undefined;
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'buscar', component: SearchPageComponent }]),
      provideFakeSupabase({ profiles: { body: [] }, ...database }).provider,
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const page = harness.routeNativeElement as HTMLElement;
  const requested = () => fetchMock.mock.calls.map(([path]) => path);
  const type = (id: string, value: string) => {
    const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = () => page.querySelector<HTMLButtonElement>('.submit')!.click();
  const status = () => page.querySelector('.status')?.textContent ?? '';
  return { page, requested, type, submit, status };
}

describe('SearchPageComponent', () => {
  beforeAll(polyfillDialog);
  afterEach(() => vi.unstubAllGlobals());

  it('busca livros, mostra capa e descrição e guarda a busca na URL', async () => {
    const { page, requested, type, submit, status } = await open('/buscar', () =>
      Response.json(BOOKS),
    );
    await vi.waitFor(() => expect(requested()).toEqual(['/api/featured/books?lista=brasil']));
    type('text', 'dom casmurro');
    submit();
    await vi.waitFor(() => expect(page.querySelector('li h2')?.textContent).toBe('Dom Casmurro'));
    expect(requested().at(-1)).toBe('/api/search/books?q=dom+casmurro&page=1');
    expect(page.querySelector('.featured')).toBeNull();
    expect(page.querySelector('li p')?.textContent).toBe('Livro de Machado de Assis, 1899');
    expect(page.querySelector('img')?.alt).toBe('Capa de Dom Casmurro');
    expect(status()).toContain('Open Library');
    expect(TestBed.inject(Router).url).toBe('/buscar?tipo=livro&q=dom%20casmurro');
  });

  it('a próxima página continua na mesma fonte', async () => {
    const { page, requested } = await open('/buscar?q=dom', () => Response.json(BOOKS));
    await vi.waitFor(() => expect(page.querySelector('nav')).not.toBeNull());
    const [previous, next] = page.querySelectorAll<HTMLButtonElement>('nav button');
    expect(previous.disabled).toBe(true);
    next.click();
    await vi.waitFor(() =>
      expect(requested().at(-1)).toBe('/api/search/books?q=dom&page=2&source=open_library'),
    );
  });

  it('ao trocar para filmes, leva o texto e deixa os filtros de livro', async () => {
    const { page, requested } = await open('/buscar?q=duna&autor=herbert', () =>
      Response.json({ ...BOOKS, source: 'tmdb', results: [] }),
    );
    page.querySelectorAll<HTMLInputElement>('[name=tipo]')[1].click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/search/films?q=duna&page=1'));
  });

  it('não busca sem texto e explica o erro da API', async () => {
    const { requested, type, submit, status } = await open('/buscar?tipo=filme', () =>
      Response.json({ error: 'missing-key' }, { status: 503 }),
    );
    submit();
    await vi.waitFor(() => expect(status()).toContain('Escreva o que você procura'));
    expect(requested()).toEqual(['/api/featured/films']);
    type('text', 'matrix');
    submit();
    await vi.waitFor(() => expect(status()).toContain('chave do TMDB'));
  });

  it('antes de buscar, mostra quatro faixas de livros ou uma de filmes', async () => {
    const { page, requested } = await open('/buscar', () => Response.json(BOOKS));
    const titles = () => [...page.querySelectorAll('.featured h2')].map((h2) => h2.textContent);
    await vi.waitFor(() =>
      expect(page.querySelector('.featured h3')?.textContent).toBe('Dom Casmurro'),
    );
    expect(titles()).toEqual([
      'Clássicos da literatura brasileira',
      'Clássicos do mundo',
      'Fantasia e ficção científica',
      'Livros que viraram filme',
    ]);
    const sections = [...page.querySelectorAll('.featured')];
    const ids = sections.map((section) => section.getAttribute('aria-labelledby'));
    expect(new Set(ids).size).toBe(4);
    expect(ids).toEqual(sections.map((section) => section.querySelector('h2')!.id));

    page.querySelectorAll<HTMLInputElement>('[name=tipo]')[1].click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/featured/films'));
    expect(titles()).toEqual(['Filmes mais vistos da semana']);
  });

  it('as faixas de baixo só pedem os livros quando aparecem', async () => {
    const { page, requested } = await open('/buscar', () => Response.json(BOOKS));
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(1));
    expect(requested()).toEqual(['/api/featured/books?lista=brasil']);
    reveal(page, 'faixa-fantasia');
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(2));
    expect(requested().slice(1)).toEqual(['/api/featured/books?lista=fantasia']);
  });

  it('o erro de uma faixa não esconde as outras', async () => {
    const { page } = await open('/buscar', (path) =>
      path.endsWith('mundo')
        ? Response.json({ error: 'upstream' }, { status: 502 })
        : Response.json(BOOKS),
    );
    for (const id of ['faixa-mundo', 'faixa-fantasia', 'faixa-cinema']) reveal(page, id);
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(3));
    const notes = [...page.querySelectorAll('.featured-note')];
    expect(notes.map((note) => note.textContent)).toEqual([
      'Não deu para carregar esta lista agora.',
    ]);
    expect(notes[0].closest('section')?.querySelector('h2')?.id).toBe('faixa-mundo');
  });

  it('sem a chave do Google Books, avisa uma vez só', async () => {
    const { page, requested } = await open('/buscar', () =>
      Response.json({ error: 'missing-key' }, { status: 503 }),
    );
    await vi.waitFor(() => expect(page.querySelectorAll('.featured-note')).toHaveLength(1));
    expect(page.querySelector('.featured-note')?.textContent).toContain('chave do Google Books');
    expect(page.querySelector('.featured')).toBeNull();
    expect(requested()).toHaveLength(1);
  });

  it('sem a chave, a faixa explica o motivo', async () => {
    const { page } = await open('/buscar?tipo=filme', () =>
      Response.json({ error: 'missing-key' }, { status: 503 }),
    );
    await vi.waitFor(() =>
      expect(page.querySelector('.featured-note')?.textContent).toContain('chave do TMDB'),
    );
  });

  it('marca o que já está no acervo e adiciona o resto pela ficha', async () => {
    localStorage.clear();
    storeAnaSession();
    const owned = { ...BOOKS.results[0], source: 'google_books' as const, externalId: 'g1' };
    const fresh = { ...BOOKS.results[0], externalId: 'OL2W', title: 'Helena' };
    const { page } = await open(
      '/buscar',
      () => Response.json({ ...BOOKS, results: [owned, fresh] }),
      {
        'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
        'POST items': { status: 201, body: null },
        'GET items': { body: { id: 'item-2' } },
        'POST collection_entries': {
          status: 201,
          body: {
            ...DOM_CASMURRO_ROW,
            id: 'entrada-2',
            item: {
              ...DOM_CASMURRO_ROW.item,
              source: 'open_library',
              external_id: 'OL2W',
              title: 'Helena',
            },
          },
        },
      },
    );
    const buttons = () => [...page.querySelectorAll<HTMLButtonElement>('.featured .add')];
    await vi.waitFor(() => expect(buttons()[0]?.textContent).toContain('No seu acervo'));
    expect(page.querySelectorAll('.stand.owned')).toHaveLength(1);

    buttons()[1].click();
    await vi.waitFor(() => expect(page.querySelector('dialog h2')?.textContent).toBe('Helena'));
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await vi.waitFor(() => expect(page.querySelector('dialog')).toBeNull());
    expect(page.querySelector('[role=status].sr-only')?.textContent).toContain('Helena entrou');
    await vi.waitFor(() => expect(buttons()[1].textContent).toContain('No seu acervo'));
  });
});
