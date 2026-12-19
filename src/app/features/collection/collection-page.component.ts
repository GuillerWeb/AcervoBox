import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { RatingStarsComponent } from '../../shared/components/rating-stars/rating-stars.component';
import { bindingFor } from '../../shared/utils/binding';
import { countLabel, describeItem } from '../../shared/utils/format';
import { SortKey, TypeFilter, filterEntries, sortEntries } from './collection-view';
import { EntryCardComponent } from './entry-card.component';
import { SAMPLE_ENTRIES } from './sample-entries';
import { ShelfComponent } from './shelf.component';

@Component({
  selector: 'app-collection-page',
  imports: [DatePipe, EntryCardComponent, RatingStarsComponent, ShelfComponent],
  templateUrl: './collection-page.component.html',
  styleUrl: './collection-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPageComponent {
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  private readonly entries = signal(SAMPLE_ENTRIES);
  private readonly chosenId = signal<string | null>(null);

  protected readonly type = signal<TypeFilter>('all');
  protected readonly sort = signal<SortKey>('finished');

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

  protected readonly visible = computed(() => filterEntries(this.entries(), this.type()));
  protected readonly rows = computed(() =>
    sortEntries(this.visible(), this.sort()).map((entry) => ({
      entry,
      binding: bindingFor(entry).className,
      description: describeItem(entry),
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
    const books = filterEntries(this.entries(), 'book').length;
    const films = filterEntries(this.entries(), 'film').length;
    return `${countLabel(books, 'livro', 'livros')} e ${countLabel(films, 'filme', 'filmes')}`;
  });

  protected choose(id: string): void {
    this.chosenId.set(id);
  }

  protected chooseFromList(id: string): void {
    this.choose(id);
    // No celular a ficha fica acima da lista: volta até ela se estiver fora da tela.
    const card = this.card().nativeElement;
    if (card.getBoundingClientRect().bottom < 120) {
      card.scrollIntoView({ block: 'center' });
    }
  }

  protected changeSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
  }
}
