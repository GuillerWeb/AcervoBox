import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CoverImageComponent } from '../../shared/components/cover-image/cover-image.component';
import { RatingStarsComponent } from '../../shared/components/rating-stars/rating-stars.component';
import { CollectionEntry } from '../../shared/models/collection-entry';
import { describeItem } from '../../shared/utils/format';

/** Ficha catalográfica do item escolhido na estante. */
@Component({
  selector: 'app-entry-card',
  imports: [CoverImageComponent, DatePipe, RatingStarsComponent],
  template: `
    @let item = entry();
    <article>
      <p class="number">{{ number() }}</p>
      <div class="body">
        <app-cover-image [url]="item.coverUrl" [title]="item.title" [type]="item.type" />
        <div>
          <h2>{{ item.title }}</h2>
          <p class="by">{{ description() }}</p>
          @if (item.rating !== null) {
            <app-rating-stars [rating]="item.rating" />
          }
        </div>
      </div>
      @if (item.opinion) {
        <p class="opinion">{{ item.opinion }}</p>
      }
      <p class="date">
        @if (item.finishedOn) {
          Terminado em {{ item.finishedOn | date: "d 'de' MMMM 'de' y" }}
        } @else if (item.status === 'em_andamento') {
          Em andamento
        } @else {
          Sem data de término
        }
      </p>
    </article>
  `,
  styleUrl: './entry-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryCardComponent {
  readonly entry = input.required<CollectionEntry>();

  protected readonly number = computed(() => `Nº ${String(this.entry().number).padStart(4, '0')}`);
  protected readonly description = computed(() => describeItem(this.entry()));
}
