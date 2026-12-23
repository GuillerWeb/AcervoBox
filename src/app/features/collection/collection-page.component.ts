import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { UsersService } from '../../core/users/users.service';
import { ConfirmButtonComponent } from '../../shared/components/confirm-button/confirm-button.component';
import { RatingStarsComponent } from '../../shared/components/rating-stars/rating-stars.component';
import { CollectionEntry, EntryStatus } from '../../shared/models/collection-entry';
import { bindingFor } from '../../shared/utils/binding';
import { downloadCsv } from '../../shared/utils/csv';
import { countLabel, describeItem, formatRating, statusLabel } from '../../shared/utils/format';
import {
  EntryFilters,
  NO_FILTERS,
  SortKey,
  StatusFilter,
  TypeFilter,
  filterEntries,
  finishedYears,
  sortEntries,
} from './collection-view';
import { StatsPanelComponent } from '../stats/stats-panel.component';
import { EntryCardComponent } from './entry-card.component';
import {
  EntryDialogComponent,
  EntryOutcome,
  EntryTarget,
} from './entry-dialog/entry-dialog.component';
import { ShelfComponent } from './shelf.component';
import { collectionCsv, csvFileName } from './collection-csv';

const STATUSES: EntryStatus[] = ['quero', 'em_andamento', 'concluido', 'abandonado'];

@Component({
  selector: 'app-collection-page',
  imports: [
    ConfirmButtonComponent,
    DatePipe,
    EntryCardComponent,
    EntryDialogComponent,
    RatingStarsComponent,
    RouterLink,
    ShelfComponent,
    StatsPanelComponent,
  ],
  templateUrl: './collection-page.component.html',
  styleUrl: './collection-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPageComponent {
  /** Vem de `/u/:username`. Sem ele, a tela mostra o acervo de quem entrou. */
  readonly username = input<string>();

  private readonly auth = inject(AuthService);
  private readonly collection = inject(CollectionService);
  private readonly users = inject(UsersService);
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  private readonly chosenId = signal<string | null>(null);

  /** O acervo é de quem entrou: só então dá para editar. */
  protected readonly own = computed(() => {
    const username = this.username()?.toLowerCase();
    return !username || username === this.auth.profile()?.username;
  });

  /** Acervo de outra pessoa, só para ler. */
  private readonly other = resource({
    params: () => (this.own() ? undefined : this.username()),
    loader: async ({ params }) => {
      const profile = await this.users.byUsername(params);
      // Sem amizade o RLS devolveria uma lista vazia; nem vale a consulta.
      const entries = profile?.isFriend ? await this.collection.entriesOf(profile.id) : [];
      return { profile, entries };
    },
  });

  protected readonly entries = computed(() => {
    if (this.own()) return this.collection.entries();
    return this.other.hasValue() ? this.other.value().entries : [];
  });
  protected readonly isLoading = computed(() =>
    this.own() ? this.collection.isLoading() : this.other.isLoading(),
  );
  protected readonly failed = computed(() =>
    this.own() ? this.collection.failed() : this.other.error() !== undefined,
  );
  protected readonly notFound = computed(
    () => !this.own() && this.other.hasValue() && this.other.value().profile === null,
  );
  /** A pessoa existe, mas ainda não é amiga: o acervo fica fechado. */
  protected readonly stranger = computed(() => {
    if (this.own() || !this.other.hasValue()) return null;
    const { profile } = this.other.value();
    return profile && !profile.isFriend ? profile : null;
  });
  protected readonly isFriend = computed(
    () => !this.own() && this.other.hasValue() && !!this.other.value().profile?.isFriend,
  );
  /** De quem são os números: de quem entrou ou do amigo. */
  protected readonly statsUserId = computed(() => {
    if (this.own()) return this.auth.user()?.id ?? null;
    return this.isFriend() && this.other.hasValue()
      ? (this.other.value().profile?.id ?? null)
      : null;
  });
  protected readonly friendBusy = signal(false);
  protected readonly friendFailed = signal(false);

  protected readonly heading = computed(() => {
    if (this.own()) return 'Meu acervo';
    return this.notFound() ? 'Nome não encontrado' : `Acervo de ${this.username()}`;
  });

  protected readonly filters = signal<EntryFilters>(NO_FILTERS);
  protected readonly sort = signal<SortKey>('finished');
  protected readonly editing = signal<Extract<EntryTarget, { kind: 'edit' }> | null>(null);
  /** Aviso lido pelo leitor de tela depois de salvar ou remover. */
  protected readonly announcement = signal('');

  protected readonly typeOptions: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: 'Tudo' },
    { value: 'book', label: 'Livros' },
    { value: 'film', label: 'Filmes' },
  ];
  protected readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'finished', label: 'Término mais recente' },
    { value: 'rating', label: 'Maior nota' },
    { value: 'title', label: 'Título' },
    { value: 'added', label: 'Incluídos por último' },
  ];
  protected readonly statusOptions = computed(() => {
    // Com só livros ou só filmes à vista, os nomes seguem o tipo ("Quero ler").
    const type = this.filters().type;
    const label = (status: EntryStatus) => statusLabel(status, type === 'all' ? null : type);
    return [
      { value: 'all' as StatusFilter, label: 'Qualquer situação' },
      ...STATUSES.map((value) => ({ value: value as StatusFilter, label: label(value) })),
      { value: 'none' as StatusFilter, label: 'Sem situação' },
    ];
  });
  protected readonly ratingOptions = [
    { value: '', label: 'Qualquer nota' },
    ...[1, 2, 3, 4, 4.5, 5].map((rating) => ({
      value: String(rating),
      label: rating === 5 ? 'Só 5 estrelas' : `${formatRating(rating)} ou mais`,
    })),
  ];
  protected readonly years = computed(() => finishedYears(this.entries()));

  protected readonly visible = computed(() => filterEntries(this.entries(), this.filters()));
  protected readonly hasFilters = computed(() => {
    const { status, minRating, year } = this.filters();
    return status !== 'all' || minRating !== null || year !== 'all';
  });
  protected readonly rows = computed(() =>
    sortEntries(this.visible(), this.sort()).map((entry) => ({
      entry,
      binding: bindingFor(entry).className,
      description: describeItem(entry),
      when: entry.status ? statusLabel(entry.status, entry.type) : 'Sem data',
    })),
  );

  /** Sem escolha, abre a ficha do último item terminado. */
  protected readonly selected = computed(() => {
    const recent = sortEntries(this.visible(), 'finished');
    return (
      recent.find((entry) => entry.id === this.chosenId()) ??
      recent.find((entry) => entry.finishedOn) ??
      recent.at(0) ??
      null
    );
  });

  protected readonly summary = computed(() => {
    const books = filterEntries(this.entries(), { type: 'book' }).length;
    const films = filterEntries(this.entries(), { type: 'film' }).length;
    return `${countLabel(books, 'livro', 'livros')} e ${countLabel(films, 'filme', 'filmes')}`;
  });

  protected choose(id: string): void {
    this.chosenId.set(id);
  }

  protected chooseFromList(id: string): void {
    this.choose(id);
    // No celular a ficha fica acima da lista: volta até ela se estiver fora da tela.
    const card = this.card()?.nativeElement;
    if (card && card.getBoundingClientRect().bottom < 120) {
      card.scrollIntoView({ block: 'center' });
    }
  }

  protected setFilter<K extends keyof EntryFilters>(key: K, value: EntryFilters[K]): void {
    this.filters.update((filters) => ({ ...filters, [key]: value }));
  }

  protected setStatus(event: Event): void {
    this.setFilter('status', this.selectValue(event) as StatusFilter);
  }

  protected setMinRating(event: Event): void {
    const value = this.selectValue(event);
    this.setFilter('minRating', value ? Number(value) : null);
  }

  protected edit(entry: CollectionEntry): void {
    this.editing.set({ kind: 'edit', entry });
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  protected clearFilters(): void {
    this.filters.update((filters) => ({ ...NO_FILTERS, type: filters.type }));
  }

  protected changeSort(event: Event): void {
    this.sort.set(this.selectValue(event) as SortKey);
  }

  /** Adiciona (quando ainda não é amizade) ou desfaz a amizade com a pessoa da página. */
  protected async toggleFriend(): Promise<void> {
    const profile = this.other.hasValue() ? this.other.value().profile : null;
    if (!profile) return;
    this.friendBusy.set(true);
    this.friendFailed.set(false);
    const ok = profile.isFriend
      ? await this.users.remove(profile.id)
      : await this.users.add(profile.id);
    this.friendBusy.set(false);
    if (!ok) {
      this.friendFailed.set(true);
      return;
    }
    this.announcement.set(
      profile.isFriend
        ? `Você e ${profile.username} não são mais amigos.`
        : `${profile.username} entrou na sua lista de amigos.`,
    );
    this.chosenId.set(null);
    this.other.reload();
  }

  /** Baixa o acervo inteiro, sem os filtros da tela. */
  protected exportCsv(): void {
    const fileName = csvFileName(this.auth.profile()?.username);
    downloadCsv(collectionCsv(this.entries()), fileName);
    this.announcement.set(`O arquivo ${fileName} foi baixado.`);
  }

  protected retry(): void {
    if (this.own()) this.collection.reload();
    else this.other.reload();
  }

  protected finishEditing(entry: CollectionEntry, outcome: EntryOutcome): void {
    this.editing.set(null);
    if (outcome === 'saved') this.announcement.set(`${entry.title} foi atualizado.`);
    if (outcome === 'removed') {
      this.chosenId.set(null);
      this.announcement.set(`${entry.title} saiu do seu acervo.`);
    }
  }
}
