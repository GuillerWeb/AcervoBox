import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Prateleira vazia do tamanho da faixa, para a página não pular quando os itens chegam. */
@Component({
  selector: 'app-strip-placeholder',
  template: `
    <p class="sr-only">Carregando…</p>
    <ul class="strip" aria-hidden="true">
      @for (slot of slots(); track slot) {
        <li>
          <div class="stand"><div class="gap"></div></div>
          <p class="item-title">&nbsp;<br />&nbsp;</p>
          <p class="item-meta">&nbsp;<br />&nbsp;</p>
          <span class="add">&nbsp;</span>
        </li>
      }
    </ul>
  `,
  styleUrl: './shelf.scss',
  styles: `
    /* Sem itens não há o que rolar, e uma área rolável vazia receberia o foco do teclado. */
    .strip {
      overflow: hidden;
    }

    .gap {
      width: 100%;
      max-width: 180px;
      aspect-ratio: 2 / 3;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StripPlaceholderComponent {
  readonly size = input.required<number>();
  protected readonly slots = computed(() => Array.from({ length: this.size() }, (_, i) => i));
}
