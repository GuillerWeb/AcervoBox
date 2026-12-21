import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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

async function open(url: string, reply: () => Response) {
  const fetchMock = vi.fn(async (input: string) => {
    void input;
    return reply();
  });
  vi.stubGlobal('fetch', fetchMock);
  Element.prototype.scrollIntoView = () => undefined;
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'buscar', component: SearchPageComponent }])],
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
  afterEach(() => vi.unstubAllGlobals());

  it('busca livros, mostra capa e descrição e guarda a busca na URL', async () => {
    const { page, requested, type, submit, status } = await open('/buscar', () =>
      Response.json(BOOKS),
    );
    await vi.waitFor(() => expect(requested()).toEqual(['/api/featured/books']));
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

  it('antes de buscar, mostra a faixa da aba escolhida', async () => {
    const { page, requested } = await open('/buscar', () => Response.json(BOOKS));
    await vi.waitFor(() =>
      expect(page.querySelector('.featured h3')?.textContent).toBe('Dom Casmurro'),
    );
    expect(page.querySelector('.featured h2')?.textContent).toContain('Clássicos');
    page.querySelectorAll<HTMLInputElement>('[name=tipo]')[1].click();
    await vi.waitFor(() => expect(requested().at(-1)).toBe('/api/featured/films'));
  });

  it('sem a chave, a faixa explica o motivo', async () => {
    const { page } = await open('/buscar?tipo=filme', () =>
      Response.json({ error: 'missing-key' }, { status: 503 }),
    );
    await vi.waitFor(() =>
      expect(page.querySelector('.featured-note')?.textContent).toContain('chave do TMDB'),
    );
  });
});
