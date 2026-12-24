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

const HORROR: SearchPage = {
  source: 'tmdb',
  page: 1,
  hasMore: false,
  results: [
    {
      type: 'film',
      source: 'tmdb',
      externalId: '694',
      title: 'O Iluminado',
      originalTitle: 'The Shining',
      creators: ['Stanley Kubrick'],
      year: 1980,
      coverUrl: null,
      genres: ['Terror'],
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
    await vi.waitFor(() =>
      expect(status()).toContain('Escreva o que você procura ou escolha um gênero.'),
    );
    expect(requested()).toEqual(['/api/featured/films']);
    type('text', 'matrix');
    submit();
    await vi.waitFor(() => expect(status()).toContain('chave do TMDB'));
  });

  it('antes de buscar, mostra dez faixas de livros ou sete de filmes', async () => {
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
      'Romance',
      'Fantasia',
      'Terror',
      'Ficção científica',
      'Policial',
      'Biografia',
    ]);
    const sections = [...page.querySelectorAll('.featured')];
    const ids = sections.map((section) => section.getAttribute('aria-labelledby'));
    expect(new Set(ids).size).toBe(10);
    expect(ids).toEqual(sections.map((section) => section.querySelector('h2')!.id));

    page.querySelectorAll<HTMLInputElement>('[name=tipo]')[1].click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/featured/films'));
    expect(titles()).toEqual([
      'Filmes mais vistos da semana',
      'Ação',
      'Comédia',
      'Drama',
      'Terror',
      'Ficção científica',
      'Animação',
    ]);
  });

  it('busca só pelo gênero, com título próprio, e guarda a escolha na URL', async () => {
    const { page, requested, type, submit } = await open('/buscar?tipo=filme', () =>
      Response.json(HORROR),
    );
    const genre = page.querySelector<HTMLSelectElement>('#genre')!;
    expect(genre.options).toHaveLength(20);
    const names = [...genre.options].slice(1).map((option) => option.textContent);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')));
    await vi.waitFor(() => expect(requested()).toEqual(['/api/featured/films']));

    genre.value = '27';
    genre.dispatchEvent(new Event('change'));
    type('year', '1999');
    expect(requested()).toHaveLength(1);
    submit();
    await vi.waitFor(() =>
      expect(requested().at(-1)).toBe('/api/search/films?genre=27&year=1999&page=1'),
    );
    expect(TestBed.inject(Router).url).toBe('/buscar?tipo=filme&genero=27&ano=1999');
    expect(page.querySelector('.genre-heading')?.textContent).toBe('Filmes de terror de 1999');
    expect(page.querySelector('.featured')).toBeNull();
    await vi.waitFor(() => expect(page.querySelector('li h3')?.textContent).toBe('O Iluminado'));
  });

  it('a URL preenche o gênero, e trocar para livros limpa a escolha', async () => {
    const { page, requested } = await open('/buscar?tipo=filme&q=casa&genero=27', () =>
      Response.json(HORROR),
    );
    expect(page.querySelector<HTMLSelectElement>('#genre')?.value).toBe('27');
    expect(page.querySelector('details')?.open).toBe(true);
    expect(requested()).toEqual(['/api/search/films?q=casa&genre=27&page=1']);
    expect(page.querySelector('.genre-heading')).toBeNull();

    page.querySelectorAll<HTMLInputElement>('[name=tipo]')[0].click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/search/books?q=casa&page=1'));
    expect(TestBed.inject(Router).url).toBe('/buscar?tipo=livro&q=casa');
    expect(page.querySelector('#genre')).toBeNull();
  });

  it('ignora gênero desconhecido ou na aba de livros', async () => {
    for (const url of ['/buscar?tipo=filme&genero=1', '/buscar?genero=27']) {
      const { page, requested } = await open(url, () => Response.json(HORROR));
      await vi.waitFor(() => expect(requested()).toHaveLength(1));
      expect(requested()[0]).toContain('/api/featured/');
      expect(page.querySelector('details')?.open).toBe(false);
      TestBed.resetTestingModule();
    }
  });

  it('"Ver mais" abre a busca do gênero e leva o foco para os resultados', async () => {
    const { page, requested } = await open('/buscar?tipo=filme', () => Response.json(HORROR));
    const links = [...page.querySelectorAll<HTMLAnchorElement>('.featured a')];
    expect(links).toHaveLength(6);
    const link = links.find((a) => a.textContent === 'Ver mais filmes de terror')!;
    expect(link.getAttribute('href')).toBe('/buscar?tipo=filme&genero=27');
    link.click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/search/films?genre=27&page=1'));
    expect(page.querySelector('.genre-heading')?.textContent).toBe('Filmes de terror');
    expect(document.activeElement).toBe(page.querySelector('.results'));
  });

  it('as faixas de gênero só pedem os filmes quando aparecem', async () => {
    const { page, requested } = await open('/buscar?tipo=filme', (path) =>
      path.endsWith('genre=35')
        ? Response.json({ error: 'upstream' }, { status: 502 })
        : Response.json(HORROR),
    );
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(1));
    expect(requested()).toEqual(['/api/featured/films']);
    reveal(page, 'faixa-genero-35');
    reveal(page, 'faixa-genero-27');
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(2));
    expect(requested().slice(1)).toEqual([
      '/api/featured/films?genre=35',
      '/api/featured/films?genre=27',
    ]);
    expect(page.querySelectorAll('.featured-note')).toHaveLength(1);
  });

  it('o filme adicionado muda em todas as faixas em que aparece', async () => {
    localStorage.clear();
    storeAnaSession();
    const film = {
      ...DOM_CASMURRO_ROW.item,
      type: 'film',
      source: 'tmdb',
      external_id: '694',
      title: 'O Iluminado',
    };
    const { page } = await open('/buscar?tipo=filme', () => Response.json(HORROR), {
      'GET collection_entries': { body: [] },
      'POST items': { status: 201, body: null },
      'GET items': { body: { id: 'item-2' } },
      'POST collection_entries': {
        status: 201,
        body: { ...DOM_CASMURRO_ROW, id: 'entrada-2', item: film },
      },
    });
    reveal(page, 'faixa-genero-27');
    await vi.waitFor(() => expect(page.querySelectorAll('.featured button.add')).toHaveLength(2));
    page.querySelector<HTMLButtonElement>('.featured button.add')!.click();
    await vi.waitFor(() => expect(page.querySelector('dialog')).not.toBeNull());
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await vi.waitFor(() => expect(page.querySelectorAll('.stand.owned')).toHaveLength(2));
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

  it('sem a chave do Google Books, avisa uma vez só e deixa as faixas de gênero', async () => {
    const { page, requested } = await open('/buscar', (path) =>
      path.includes('genre=')
        ? Response.json(BOOKS)
        : Response.json({ error: 'missing-key' }, { status: 503 }),
    );
    await vi.waitFor(() => expect(page.querySelectorAll('.featured-note')).toHaveLength(1));
    expect(page.querySelector('.featured-note')?.textContent).toContain('chave do Google Books');
    expect(page.querySelectorAll('.featured')).toHaveLength(6);
    await vi.waitFor(() => expect(page.querySelectorAll('.featured h3')).toHaveLength(1));
    expect(requested()).toEqual([
      '/api/featured/books?lista=brasil',
      '/api/featured/books?genre=romance',
    ]);
  });

  it('"Ver mais" de um gênero de livro abre a lista dele, com páginas', async () => {
    const { page, requested, type, submit } = await open('/buscar', () => Response.json(BOOKS));
    const links = [...page.querySelectorAll<HTMLAnchorElement>('.featured a')];
    expect(links.map((a) => a.textContent)).toEqual([
      'Ver mais livros de romance',
      'Ver mais livros de fantasia',
      'Ver mais livros de terror',
      'Ver mais livros de ficção científica',
      'Ver mais livros policiais',
      'Ver mais biografias',
    ]);
    expect(links[2].getAttribute('href')).toBe('/buscar?tipo=livro&genero=terror');
    links[2].click();
    await vi.waitFor(() => expect(page.querySelector('nav')).not.toBeNull());
    expect(requested().at(-1)).toBe('/api/search/books?genre=terror&page=1');
    expect(page.querySelector('.genre-heading')?.textContent).toBe('Livros de terror');
    expect(page.querySelector('.featured')).toBeNull();
    expect(page.querySelector('details')?.open).toBe(false);

    page.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
    await vi.waitFor(() =>
      expect(requested().at(-1)).toBe('/api/search/books?genre=terror&page=2&source=open_library'),
    );
    expect(TestBed.inject(Router).url).toContain('genero=terror&pagina=2');

    // Escrever algo toma o lugar do gênero.
    type('text', 'drácula');
    submit();
    await vi.waitFor(() =>
      expect(TestBed.inject(Router).url).toBe('/buscar?tipo=livro&q=dr%C3%A1cula'),
    );
    await vi.waitFor(() => expect(page.querySelector('.genre-heading')).toBeNull());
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
