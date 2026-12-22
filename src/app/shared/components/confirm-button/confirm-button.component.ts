import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/**
 * Ação em dois cliques: o primeiro pergunta, o segundo confirma.
 * Enquanto `busy` estiver ligado, os botões ficam desativados.
 */
@Component({
  selector: 'app-confirm-button',
  template: `
    @if (asking()) {
      <span class="ask" role="group" [attr.aria-label]="question()">
        <span class="question">{{ question() }}</span>
        <button type="button" class="yes" [disabled]="busy()" (click)="confirmed.emit()">
          {{ busy() ? busyLabel() : confirmLabel() }}
        </button>
        <button type="button" class="no" [disabled]="busy()" (click)="cancel()">Cancelar</button>
      </span>
    } @else {
      <button type="button" class="start" [class.quiet]="quiet()" (click)="ask()">
        {{ label() }}
        @if (context()) {
          <span class="sr-only">{{ context() }}</span>
        }
      </button>
    }
  `,
  styleUrl: './confirm-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmButtonComponent {
  readonly label = input.required<string>();
  /** Texto só para leitor de tela, completando o rótulo ("bia"). */
  readonly context = input('');
  readonly question = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly busyLabel = input('Salvando…');
  readonly busy = input(false);
  /** Link discreto em vez de botão cheio. */
  readonly quiet = input(false);
  readonly confirmed = output();

  protected readonly asking = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected ask(): void {
    this.asking.set(true);
    // O foco vai para a confirmação, que tomou o lugar do botão.
    afterNextRender(() => this.host.querySelector<HTMLButtonElement>('.yes')?.focus(), {
      injector: this.injector,
    });
  }

  protected cancel(): void {
    this.asking.set(false);
    afterNextRender(() => this.host.querySelector<HTMLButtonElement>('.start')?.focus(), {
      injector: this.injector,
    });
  }
}
