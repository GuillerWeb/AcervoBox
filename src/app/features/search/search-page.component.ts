import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SearchApiService, SearchQuery, searchErrorCode } from '../../core/api/search-api.service';
import { CollectionService } from '../../core/collection/collection.service';
import {
  EntryDialogComponent,
  EntryOutcome,
  EntryTarget,
} from '../collection/entry-dialog/entry-dialog.component';
import { CoverImageComponent } from '../../shared/components/cover-image/cover-image.component';
import { ItemType, itemKey } from '../../shared/models/collection-entry';
import { FILM_GENRES } from '../../shared/models/film-genres';
import { SearchErrorCode, SearchResult } from '../../shared/models/search-result';
import { describeItem } from '../../shared/utils/format';
import { FeaturedStripComponent } from './featured-strip.component';
import { STRIPS } from './featured-strips';
import { genreOf, hasTerms, queryFromUrl, urlFromQuery } from './search-params';
import { StripPlaceholderComponent } from './strip-placeholder.component';

const EMPTY_FILM = 'Escreva o que você procura ou escolha um gênero.';

const MESSAGES: Record<SearchErrorCode, string> = {
  empty: 'Escreva o que você procura.',
  'too-long': 'Use no máximo 100 letras em cada campo.',
  'invalid-isbn': 'O ISBN tem 10 ou 13 números. Confira no verso do livro.',
  'invalid-year': 'Escreva o ano com quatro números, como 1999.',
  'invalid-param': 'Essa busca não é válida. Comece de novo pelo campo acima.',
  'missing-key': 'A busca de filmes precisa da chave do TMDB, que falta ou foi recusada.',
  upstream: 'A busca não respondeu. Confira sua conexão e tente de novo.',
};

@Component({
  selector: 'app-search-page',
  imports: [
    CoverImageComponent,
    EntryDialogComponent,
    FeaturedStripComponent,
    ReactiveFormsModule,
    RouterLink,
    StripPlaceholderComponent,
  ],
  templateUrl: './search-page.component.html',
  styleUrls: ['./shelf.scss', './search-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPageComponent {
  private readonly api = inject(SearchApiService);
  private readonly collection = inject(CollectionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly textInput = viewChild.required<ElementRef<HTMLInputElement>>('textInput');
  private readonly resultsTop = viewChild.required<ElementRef<HTMLElement>>('resultsTop');

  private readonly urlParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly query = computed(() => queryFromUrl(this.urlParams()));
  protected readonly searching = computed(() => hasTerms(this.query()));
  /** Tentou buscar sem escrever nada nem escolher um gênero. */
  protected readonly emptySubmit = signal(false);

  protected readonly typeOptions: { value: ItemType; label: string }[] = [
    { value: 'book', label: 'Livros' },
    { value: 'film', label: 'Filmes' },
  ];
  protected readonly languages = [
    { value: 'pt', label: 'Português' },
    { value: 'en', label: 'Inglês' },
    { value: 'es', label: 'Espanhol' },
    { value: 'fr', label: 'Francês' },
    { value: 'it', label: 'Italiano' },
    { value: 'de', label: 'Alemão' },
    { value: 'ja', label: 'Japonês' },
  ];

  protected readonly genres = FILM_GENRES;

  protected readonly form = inject(NonNullableFormBuilder).group({
    text: '',
    title: '',
    author: '',
    isbn: '',
    year: '',
    genre: '',
    lang: '',
  });

  protected readonly search = resource({
    params: () => (this.searching() ? this.query() : undefined),
    loader: ({ params, abortSignal }) => this.api.search(params, abortSignal),
  });

  /** Faixas da aba, antes de buscar. Sem a chave, ficam só as que não precisam dela. */
  protected readonly strips = computed(() => {
    const { type } = this.query();
    return STRIPS[type].filter((strip) => strip.keyless || !this.missingKey()[type]);
  });
  /** Nome da lista quando a busca é só por gênero, com ou sem ano. */
  protected readonly genreHeading = computed(() => {
    const { type, text, genre, year } = this.query();
    const heading = text.trim() ? undefined : genreOf(type, genre)?.heading;
    return heading && type === 'film' && year ? `${heading} de ${year}` : heading;
  });
  /** Abas sem a chave da API: um aviso só toma o lugar das faixas que precisam dela. */
  protected readonly missingKey = signal<Partial<Record<ItemType, boolean>>>({});

  protected readonly page = computed(() =>
    this.search.hasValue() ? this.search.value() : undefined,
  );
  protected readonly rows = computed(() => {
    const owned = this.collection.byItem();
    return (this.page()?.results ?? []).map((item) => ({
      item,
      description: describeItem(item),
      owned: owned.has(itemKey(item)),
    }));
  });

  /** Ficha aberta para adicionar ou editar. */
  protected readonly target = signal<EntryTarget | null>(null);
  /** Aviso lido pelo leitor de tela depois de salvar. */
  protected readonly announcement = signal('');
  protected readonly error = computed(() => {
    if (this.emptySubmit()) return this.query().type === 'film' ? EMPTY_FILM : MESSAGES.empty;
    const error = this.search.error();
    return error ? MESSAGES[searchErrorCode(error)] : '';
  });
  protected readonly hasFilters = computed(() => {
    const { type, title, author, isbn, year, genre, lang } = this.query();
    return !!(title || author || isbn || year || lang || (type === 'film' && genre));
  });

  constructor() {
    // Voltar e avançar no navegador também atualizam os campos.
    effect(() => {
      const { text, title, author, isbn, year, genre, lang } = this.query();
      this.form.setValue({ text, title, author, isbn, year, genre, lang });
    });
  }

  protected submit(): void {
    const query = this.draft();
    this.emptySubmit.set(!hasTerms(query));
    if (this.emptySubmit()) {
      this.textInput().nativeElement.focus();
      return;
    }
    const queryParams = urlFromQuery(query);
    const current = urlFromQuery({ ...this.query(), page: 1 });
    // A mesma busca não muda a URL, então é refeita aqui.
    if (this.query().page === 1 && JSON.stringify(queryParams) === JSON.stringify(current)) {
      this.search.reload();
    }
    void this.router.navigate([], { queryParams });
  }

  /** Troca o tipo levando o texto; os filtros de um não servem para o outro. */
  protected changeType(type: ItemType): void {
    this.emptySubmit.set(false);
    const empty = { title: '', author: '', isbn: '', year: '', genre: '', lang: '' };
    void this.router.navigate([], {
      queryParams: urlFromQuery({ ...this.draft(), ...empty, type }),
    });
  }

  protected goTo(page: number): void {
    const source = this.page()?.source ?? null;
    void this.router.navigate([], { queryParams: urlFromQuery({ ...this.query(), page, source }) });
    this.showResults();
  }

  /** "Ver mais" some junto com as faixas, então o foco vai para os resultados. */
  protected leaveStrips(event: MouseEvent): void {
    // Com essas teclas o link abre em outra aba, e esta fica como está.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    this.showResults();
  }

  /** Item novo abre a ficha para adicionar; o que já está no acervo abre para editar. */
  protected open(item: SearchResult): void {
    const entry = this.collection.byItem().get(itemKey(item));
    this.target.set(entry ? { kind: 'edit', entry } : { kind: 'add', item });
  }

  protected finishEntry(target: EntryTarget, outcome: EntryOutcome): void {
    this.target.set(null);
    const title = target.kind === 'add' ? target.item.title : target.entry.title;
    const messages: Record<EntryOutcome, string> = {
      saved: target.kind === 'add' ? `${title} entrou no seu acervo.` : `${title} foi atualizado.`,
      removed: `${title} saiu do seu acervo.`,
      cancelled: '',
    };
    this.announcement.set(messages[outcome]);
  }

  protected noteMissingKey(type: ItemType): void {
    this.missingKey.update((types) => ({ ...types, [type]: true }));
  }

  private showResults(): void {
    this.resultsTop().nativeElement.scrollIntoView({ block: 'start' });
    this.resultsTop().nativeElement.focus({ preventScroll: true });
  }

  private draft(): SearchQuery {
    const { type } = this.query();
    const fields = this.form.getRawValue();
    // A aba de livros não tem campo de gênero: ele só vem pelo "Ver mais".
    const genre = type === 'film' ? fields.genre : '';
    return { ...fields, genre, type, page: 1, source: null };
  }
}
