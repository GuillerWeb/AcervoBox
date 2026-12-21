import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';

const FONT_TIMEOUT = 1500;

/** Biblioteca em 3D. É decorativa: se o navegador não tiver WebGL, fica só o fundo. */
@Component({
  selector: 'app-auth-scene',
  template: '',
  styles: `
    :host {
      display: block;
      overflow: hidden;
      background: #2a1c13;
    }

    :host ::ng-deep canvas {
      opacity: 0;
      transition: opacity 0.7s ease-out;
    }

    :host(.ready) ::ng-deep canvas {
      opacity: 1;
    }
  `,
  host: { '[class.ready]': 'ready()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthSceneComponent {
  /** Largura que o formulário ocupa à direita nas telas largas. */
  readonly panelWidth = input(460);

  protected readonly ready = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => void this.mount());
  }

  private async mount(): Promise<void> {
    // As páginas e lombadas são desenhadas com a Literata, então ela precisa chegar antes.
    // `document.fonts` falta só no jsdom dos testes.
    const fonts = Promise.allSettled([
      document.fonts?.load('600 40px "Literata Variable"'),
      document.fonts?.load('italic 400 20px "Literata Variable"'),
    ]);
    const timeout = new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT));
    const [{ mountLibrary }] = await Promise.all([
      import('./biblioteca-3d/library'),
      Promise.race([fonts, timeout]),
    ]);
    if (this.destroyRef.destroyed) return;
    try {
      const library = mountLibrary(this.host, this.panelWidth());
      this.destroyRef.onDestroy(() => library.dispose());
      await library.ready;
      this.ready.set(true);
    } catch (error) {
      console.warn('Cena 3D indisponível neste navegador.', error);
    }
  }
}
