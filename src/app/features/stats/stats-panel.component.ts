import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  untracked,
} from '@angular/core';
import { StatsService, UserStats } from '../../core/stats/stats.service';
import { formatRating } from '../../shared/utils/format';

/** Números do acervo de uma pessoa: totais, médias, terminados por ano e notas dadas. */
@Component({
  selector: 'app-stats-panel',
  templateUrl: './stats-panel.component.html',
  styleUrl: './stats-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsPanelComponent {
  readonly userId = input.required<string>();
  /** Muda quando o acervo muda, para os números acompanharem sem recarregar a tela. */
  readonly revision = input<unknown>();

  private readonly service = inject(StatsService);

  private readonly data = resource({
    params: () => this.userId(),
    loader: ({ params }) => this.service.of(params),
  });

  protected readonly stats = computed(() => (this.data.hasValue() ? this.data.value() : null));
  protected readonly failed = computed(() => this.data.error() !== undefined);
  protected readonly formatRating = formatRating;

  protected readonly averages = computed(() => {
    const stats = this.stats();
    return stats ? describeAverages(stats) : '';
  });

  protected readonly years = computed(() => {
    const perYear = this.stats()?.perYear ?? [];
    const top = Math.max(1, ...perYear.map((year) => year.books + year.films));
    return perYear.map((year) => ({
      ...year,
      total: year.books + year.films,
      books: { count: year.books, height: (year.books / top) * 100 },
      films: { count: year.films, height: (year.films / top) * 100 },
    }));
  });

  protected readonly ratings = computed(() => {
    const ratings = this.stats()?.ratings ?? [];
    const top = Math.max(1, ...ratings.map((row) => row.total));
    return ratings.map((row) => ({ ...row, width: (row.total / top) * 100 }));
  });

  protected readonly rated = computed(() => this.ratings().some((row) => row.total > 0));

  constructor() {
    // A primeira leitura já sai do `resource`; depois, cada mudança no acervo recarrega.
    let first = true;
    effect(() => {
      this.revision();
      if (first) {
        first = false;
        return;
      }
      untracked(() => this.data.reload());
    });
  }

  protected retry(): void {
    this.data.reload();
  }
}

/** Ex.: "Nos livros a média é 4,2 e nos filmes, 3,9." */
export function describeAverages(stats: UserStats): string {
  const { averageBooks: books, averageFilms: films } = stats;
  if (books !== null && films !== null) {
    return `Nos livros a média é ${formatRating(books)} e nos filmes, ${formatRating(films)}.`;
  }
  if (books !== null) return `Só os livros têm nota até agora, com média ${formatRating(books)}.`;
  if (films !== null) return `Só os filmes têm nota até agora, com média ${formatRating(films)}.`;
  return 'Nenhum item tem nota ainda.';
}
