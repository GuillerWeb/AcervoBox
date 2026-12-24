import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  resource,
} from '@angular/core';
import { SearchApiService, searchErrorCode } from '../../core/api/search-api.service';
import { CollectionService } from '../../core/collection/collection.service';
import { CoverImageComponent } from '../../shared/components/cover-image/cover-image.component';
import { itemKey } from '../../shared/models/collection-entry';
import { SearchResult } from '../../shared/models/search-result';
import { describeItem } from '../../shared/utils/format';
import { Strip } from './featured-strips';
import { StripPlaceholderComponent } from './strip-placeholder.component';

/** Itens de uma faixa da tela de busca. Cuida do próprio carregamento e do próprio erro. */
@Component({
  selector: 'app-featured-strip',
  imports: [CoverImageComponent, StripPlaceholderComponent],
  template: `
    @if (items.error()) {
      <p class="featured-note">Não deu para carregar esta lista agora.</p>
    } @else if (items.isLoading()) {
      <app-strip-placeholder [size]="strip().size" />
    } @else {
      <ul class="strip">
        @for (row of rows(); track row.item.externalId) {
          <li>
            <div class="stand" [class.owned]="row.owned">
              <app-cover-image
                [url]="row.item.coverUrl"
                [title]="row.item.title"
                [type]="row.item.type"
              />
            </div>
            <h3 class="item-title">{{ row.item.title }}</h3>
            <p class="item-meta">{{ row.description }}</p>
            <button
              type="button"
              class="add"
              (click)="chosen.emit(row.item)"
              (focus)="showWhole($event)"
            >
              {{ row.owned ? 'No seu acervo' : 'Adicionar' }}
              <span class="sr-only">{{ row.owned ? ', editar' : 'ao acervo' }}</span>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styleUrl: './shelf.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturedStripComponent {
  private readonly api = inject(SearchApiService);
  private readonly collection = inject(CollectionService);

  readonly strip = input.required<Strip>();
  /** Item escolhido para adicionar ou editar. */
  readonly chosen = output<SearchResult>();
  /** Falta a chave da API, o que vale para todas as faixas da aba. */
  readonly missingKey = output<void>();

  protected readonly items = resource({
    params: () => this.strip().list,
    loader: ({ params, abortSignal }) => this.api.featured(params, abortSignal),
  });
  protected readonly rows = computed(() => {
    const owned = this.collection.byItem();
    return (this.items.hasValue() ? this.items.value().results : []).map((item) => ({
      item,
      description: describeItem(item),
      owned: owned.has(itemKey(item)),
    }));
  });

  /** No celular, o navegador não rola a faixa se o botão já aparece pela metade. */
  protected showWhole(event: FocusEvent): void {
    const button = event.target as HTMLElement;
    if (button.matches(':focus-visible')) {
      button.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    }
  }

  constructor() {
    effect(() => {
      const error = this.items.error();
      if (error && searchErrorCode(error) === 'missing-key') this.missingKey.emit();
    });
  }
}
