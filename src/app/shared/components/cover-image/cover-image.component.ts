import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { ItemType } from '../../models/collection-entry';
import { bindingFor } from '../../utils/binding';

/** Capa do item. Sem imagem, ou se ela falhar, mostra uma capa de tecido com o título. */
@Component({
  selector: 'app-cover-image',
  template: `
    @if (src(); as url) {
      <img
        [src]="url"
        [alt]="'Capa de ' + title()"
        [attr.loading]="priority() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="priority() ? 'high' : null"
        (error)="src.set(null)"
      />
    } @else {
      <div class="cloth" [class]="binding()">
        <span aria-hidden="true">{{ title() }}</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      align-self: start;
      aspect-ratio: 2 / 3;
      container-type: inline-size;
    }
    img,
    .cloth {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .cloth {
      display: grid;
      place-items: center;
      padding: 18% 13% 42%;
      overflow: hidden;
      position: relative;
      background: var(--cloth);
      color: var(--cloth-ink);
    }
    /* O desenho da capa padrão é gravado na cor que contrasta com o tecido. */
    .cloth::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--cloth-ink);
      opacity: 0.7;
      mask: url('/assets/capa-padrao.svg') center / 100% 100% no-repeat;
    }
    span {
      font: 400 11cqi/1.2 var(--font-title);
      text-align: center;
      text-wrap: balance;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoverImageComponent {
  readonly url = input.required<string | null>();
  readonly title = input.required<string>();
  readonly type = input.required<ItemType>();
  /** Capa que aparece grande logo ao abrir a tela: carrega na hora e antes das outras. */
  readonly priority = input(false);

  protected readonly src = linkedSignal(() => this.url());
  protected readonly binding = computed(
    () => bindingFor({ type: this.type(), title: this.title() }).className,
  );
}
