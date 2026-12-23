import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CoverImageComponent } from '../../shared/components/cover-image/cover-image.component';
import { RatingStarsComponent } from '../../shared/components/rating-stars/rating-stars.component';
import { CollectionEntry } from '../../shared/models/collection-entry';
import { describeGenres, describeItem, statusLabel } from '../../shared/utils/format';

/** Ficha catalográfica do item escolhido na estante. */
@Component({
  selector: 'app-entry-card',
  imports: [CoverImageComponent, DatePipe, RatingStarsComponent],
  template: `
    @let item = entry();
    <article>
      <p class="number">{{ number() }}</p>
      <div class="body">
        <app-cover-image
          [url]="item.coverUrl"
          [title]="item.title"
          [type]="item.type"
          [priority]="true"
        />
        <div>
          <h2>{{ item.title }}</h2>
          <p class="by">{{ description() }}</p>
          @if (genres()) {
            <p class="genres">{{ genres() }}</p>
          }
          @if (item.rating !== null) {
            <app-rating-stars [rating]="item.rating" />
          }
        </div>
      </div>
      @if (item.opinion) {
        <p class="opinion">{{ item.opinion }}</p>
      }
      <div class="foot">
        <p class="date">
          @if (item.finishedOn) {
            Terminado em {{ item.finishedOn | date: "d 'de' MMMM 'de' y" }}
          } @else if (item.status) {
            {{ status() }}
          } @else {
            Sem data de término
          }
        </p>
        @if (editable()) {
          <button type="button" (click)="edit.emit()">Editar</button>
        }
      </div>
    </article>
  `,
  styleUrl: './entry-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryCardComponent {
  readonly entry = input.required<CollectionEntry>();
  /** Só a dona ou o dono do acervo vê o botão de editar. */
  readonly editable = input(false);
  readonly edit = output();

  protected readonly number = computed(() => `Nº ${String(this.entry().number).padStart(4, '0')}`);
  protected readonly description = computed(() => describeItem(this.entry()));
  protected readonly genres = computed(() => describeGenres(this.entry().genres));
  protected readonly status = computed(() => {
    const { status, type } = this.entry();
    return status ? statusLabel(status, type) : '';
  });
}
