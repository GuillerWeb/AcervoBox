import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { CollectionEntry } from '../../shared/models/collection-entry';
import { bindingFor } from '../../shared/utils/binding';
import { groupByYear } from './collection-view';

/** Estante com as lombadas do acervo, separadas por ano de término. */
@Component({
  selector: 'app-shelf',
  templateUrl: './shelf.component.html',
  styleUrl: './shelf.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShelfComponent {
  readonly entries = input.required<CollectionEntry[]>();
  readonly selectedId = input.required<string | null>();
  readonly picked = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly groups = computed(() =>
    groupByYear(this.entries()).map((group) => ({
      label: group.label,
      spines: group.entries.map((entry) => ({ entry, binding: bindingFor(entry) })),
    })),
  );
  private readonly order = computed(() =>
    this.groups().flatMap((group) => group.spines.map((spine) => spine.entry.id)),
  );

  constructor() {
    // Mantém a lombada escolhida à vista, rolando só a estante, nunca a página.
    afterRenderEffect(() => {
      const spine = this.findSpine(this.selectedId());
      const scroller = this.host.querySelector<HTMLElement>('.scroller');
      if (!spine || !scroller) return;
      const box = scroller.getBoundingClientRect();
      const target = spine.getBoundingClientRect();
      if (target.left < box.left + 16 || target.right > box.right - 16) {
        scroller.scrollLeft += target.left - box.left - (box.width - target.width) / 2;
      }
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    const ids = this.order();
    const index = ids.indexOf(this.selectedId() ?? '');
    const targets: Partial<Record<string, number>> = {
      ArrowRight: Math.min(index + 1, ids.length - 1),
      ArrowLeft: Math.max(index - 1, 0),
      Home: 0,
      End: ids.length - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.picked.emit(ids[next]);
    this.findSpine(ids[next])?.focus({ preventScroll: true });
  }

  private findSpine(id: string | null): HTMLElement | null {
    const spines = this.host.querySelectorAll<HTMLElement>('[data-entry]');
    return Array.from(spines).find((spine) => spine.dataset['entry'] === id) ?? null;
  }
}
