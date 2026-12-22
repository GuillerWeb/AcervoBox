import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatRating } from '../../utils/format';

const STEP = 0.5;
const MAX = 5;

/**
 * Campo de nota de 0 a 5, em meias estrelas. Clicar na metade esquerda de uma estrela
 * dá meia; no teclado, as setas andam de meia em meia e Delete tira a nota.
 */
@Component({
  selector: 'app-rating-input',
  template: `
    <div
      class="stars"
      role="slider"
      [attr.tabindex]="disabled() ? -1 : 0"
      [attr.aria-labelledby]="labelledBy()"
      aria-valuemin="0"
      aria-valuemax="5"
      [attr.aria-valuenow]="value()"
      [attr.aria-valuetext]="valueText()"
      [attr.aria-disabled]="disabled() || null"
      (keydown)="onKeydown($event)"
      (pointerleave)="preview.set(null)"
      (blur)="onTouched()"
    >
      @for (clip of clips(); track $index) {
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          (pointermove)="preview.set(pointed($event, $index))"
          (click)="choose(pointed($event, $index))"
        >
          <path class="outline" [attr.d]="star" />
          <path class="fill" [attr.d]="star" [style.clip-path]="clip" />
        </svg>
      }
    </div>
    <span class="value" aria-hidden="true">{{ shown() === null ? 'Sem nota' : label() }}</span>
    @if (value() !== null && !disabled()) {
      <button type="button" class="clear" (click)="choose(null)">Tirar a nota</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 14px;
    }
    .stars {
      display: inline-flex;
      gap: 2px;
      padding: 4px;
      margin: -4px;
      border-radius: 4px;
      cursor: pointer;
      touch-action: manipulation;
    }
    svg {
      width: 34px;
      height: 34px;
      color: var(--star);
    }
    .outline {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.2;
      stroke-linejoin: round;
    }
    .fill {
      fill: currentColor;
      transform-box: view-box;
    }
    .value {
      min-width: 4.5em;
      color: var(--ink-soft);
      font-variant-numeric: lining-nums tabular-nums;
    }
    .clear {
      padding: 4px 0;
      border: 0;
      background: none;
      color: var(--ink-soft);
      font-size: 0.9375rem;
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    .clear:hover {
      color: var(--ink);
    }
    :host([aria-disabled='true']) .stars {
      opacity: 0.5;
      cursor: default;
    }
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RatingInputComponent),
      multi: true,
    },
  ],
  host: { '[attr.aria-disabled]': 'disabled() || null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingInputComponent implements ControlValueAccessor {
  /** Id do texto que dá nome ao campo. */
  readonly labelledBy = input<string | null>(null);

  protected readonly value = signal<number | null>(null);
  protected readonly preview = signal<number | null>(null);
  protected readonly disabled = signal(false);
  /** Ao passar o mouse, mostra a nota que o clique daria. */
  protected readonly shown = computed(() => this.preview() ?? this.value());
  protected readonly label = computed(() => formatRating(this.shown() ?? 0));
  protected readonly valueText = computed(() => {
    const value = this.value();
    return value === null ? 'Sem nota' : `${formatRating(value)} de 5`;
  });

  protected readonly star =
    'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z';
  protected readonly clips = computed(() =>
    [0, 1, 2, 3, 4].map((index) => {
      const fill = Math.min(1, Math.max(0, (this.shown() ?? 0) - index));
      return `inset(0 ${(1 - fill) * 100}% 0 0)`;
    }),
  );

  private onChange: (value: number | null) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.value.set(value === null || value === undefined ? null : Number(value));
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected pointed(event: MouseEvent, index: number): number {
    const box = (event.currentTarget as Element).getBoundingClientRect();
    return event.clientX - box.left < box.width / 2 ? index + STEP : index + 1;
  }

  protected choose(value: number | null): void {
    if (this.disabled()) return;
    this.value.set(value);
    this.onChange(value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const current = this.value();
    const keys: Partial<Record<string, number | null>> = {
      ArrowRight: Math.min(MAX, (current ?? 0) + STEP),
      ArrowUp: Math.min(MAX, (current ?? 0) + STEP),
      ArrowLeft: Math.max(0, (current ?? STEP) - STEP),
      ArrowDown: Math.max(0, (current ?? STEP) - STEP),
      Home: 0,
      End: MAX,
      Delete: null,
      Backspace: null,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    this.choose(keys[event.key] ?? null);
  }
}
