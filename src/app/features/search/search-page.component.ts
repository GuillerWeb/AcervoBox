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
import { ActivatedRoute, Router } from '@angular/router';
import { SearchApiService, SearchError, SearchQuery } from '../../core/api/search-api.service';
import { CollectionService } from '../../core/collection/collection.service';
import {
  EntryDialogComponent,
  EntryOutcome,
  EntryTarget,
} from '../collection/entry-dialog/entry-dialog.component';
import { CoverImageComponent } from '../../shared/components/cover-image/cover-image.component';
import { ItemType, itemKey } from '../../shared/models/collection-entry';
import { SearchErrorCode, SearchResult } from '../../shared/models/search-result';
import { describeItem } from '../../shared/utils/format';
import { hasTerms, queryFromUrl, urlFromQuery } from './search-params';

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
  imports: [CoverImageComponent, EntryDialogComponent, ReactiveFormsModule],
  templateUrl: './search-page.component.html',
  styleUrl: './search-page.component.scss',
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
  /** Tentou buscar sem escrever nada. */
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

  protected readonly form = inject(NonNullableFormBuilder).group({
    text: '',
    title: '',
    author: '',
    isbn: '',
    year: '',
    lang: '',
  });

  protected readonly search = resource({
    params: () => (this.searching() ? this.query() : undefined),
    loader: ({ params, abortSignal }) => this.api.search(params, abortSignal),
  });

  /** Antes de buscar: filmes da semana ou clássicos brasileiros, conforme a aba. */
  protected readonly featured = resource({
    params: () => (this.searching() ? undefined : this.query().type),
    loader: ({ params, abortSignal }) => this.api.featured(params, abortSignal),
  });
  protected readonly featuredRows = computed(() =>
    this.toRows(this.featured.hasValue() ? this.featured.value().results : []),
  );
  protected readonly featuredError = computed(() => {
    const error = this.featured.error();
    if (!error) return '';
    const source = error instanceof SearchError ? error : error.cause;
    const missingKey = source instanceof SearchError && source.code === 'missing-key';
    if (!missingKey) return 'Não deu para carregar esta lista agora.';
    return this.query().type === 'film'
      ? 'Os filmes da semana aparecem quando a chave do TMDB estiver configurada.'
      : 'Os clássicos aparecem quando a chave do Google Books estiver configurada.';
  });

  protected readonly page = computed(() =>
    this.search.hasValue() ? this.search.value() : undefined,
  );
  protected readonly rows = computed(() => this.toRows(this.page()?.results ?? []));

  /** Ficha aberta para adicionar ou editar. */
  protected readonly target = signal<EntryTarget | null>(null);
  /** Aviso lido pelo leitor de tela depois de salvar. */
  protected readonly announcement = signal('');
  protected readonly error = computed(() => {
    if (this.emptySubmit()) return MESSAGES.empty;
    const error = this.search.error();
    if (!error) return '';
    // O resource pode embrulhar o erro original.
    const source = error instanceof SearchError ? error : error.cause;
    return MESSAGES[source instanceof SearchError ? source.code : 'upstream'];
  });
  protected readonly hasFilters = computed(() => {
    const { title, author, isbn, year, lang } = this.query();
    return !!(title || author || isbn || year || lang);
  });

  constructor() {
    // Voltar e avançar no navegador também atualizam os campos.
    effect(() => {
      const { text, title, author, isbn, year, lang } = this.query();
      this.form.setValue({ text, title, author, isbn, year, lang });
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
    const empty = { title: '', author: '', isbn: '', year: '', lang: '' };
    void this.router.navigate([], {
      queryParams: urlFromQuery({ ...this.draft(), ...empty, type }),
    });
  }

  protected goTo(page: number): void {
    const source = this.page()?.source ?? null;
    void this.router.navigate([], { queryParams: urlFromQuery({ ...this.query(), page, source }) });
    this.resultsTop().nativeElement.scrollIntoView({ block: 'start' });
    this.resultsTop().nativeElement.focus({ preventScroll: true });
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

  private toRows(items: SearchResult[]) {
    const owned = this.collection.byItem();
    return items.map((item) => ({
      item,
      description: describeItem(item),
      owned: owned.has(itemKey(item)),
    }));
  }

  private draft(): SearchQuery {
    return { ...this.form.getRawValue(), type: this.query().type, page: 1, source: null };
  }
}
