import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatRating } from '../../utils/format';

@Component({
  selector: 'app-rating-stars',
  template: `
    <span class="stars" aria-hidden="true">
      @for (clip of clips(); track $index) {
        <svg viewBox="0 0 24 24">
          <path class="outline" [attr.d]="star" />
          <path class="fill" [attr.d]="star" [style.clip-path]="clip" />
        </svg>
      }
    </span>
    <span class="value" aria-hidden="true">{{ label() }}</span>
    <span class="sr-only">Nota {{ label() }} de 5</span>
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0.5em;
      white-space: nowrap;
    }
    .stars {
      display: inline-flex;
      gap: 1px;
    }
    svg {
      width: 1.05em;
      height: 1.05em;
      color: var(--star);
    }
    .outline {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.4;
      stroke-linejoin: round;
    }
    .fill {
      fill: currentColor;
      /* O recorte em % usa a caixa do SVG, não a do desenho. */
      transform-box: view-box;
    }
    .value {
      font-variant-numeric: lining-nums tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingStarsComponent {
  readonly rating = input.required<number>();

  protected readonly star =
    'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z';
  protected readonly label = computed(() => formatRating(this.rating()));
  protected readonly clips = computed(() =>
    [0, 1, 2, 3, 4].map((index) => {
      const fill = Math.min(1, Math.max(0, this.rating() - index));
      return `inset(0 ${(1 - fill) * 100}% 0 0)`;
    }),
  );
}
