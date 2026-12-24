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

/**
 * Biblioteca em 3D. É decorativa: se o navegador não tiver WebGL, fica só a foto.
 * Enquanto a cena prepara os shaders e as texturas, o fundo mostra uma foto do primeiro
 * quadro dela, em cada tema (`public/assets/cena/`), e a cena viva entra por cima.
 * A cor é a do céu da cena (`applyTheme` em `library.ts`), para o instante antes da foto.
 */
@Component({
  selector: 'app-auth-scene',
  template: '',
  styles: `
    /*
     * A câmera tem campo de visão vertical fixo, então a cena cresce com a altura, e o
     * centro dela fica no meio da área livre: (largura - painel) / 2. A foto tem 3000 x 1000,
     * foi tirada com o painel de 460 px e tem o centro em x = 1270, ou 1,27 altura.
     * Com a foto na altura da tela, 50% a põe em (largura - 3 alturas) / 2; somando
     * 0,23 altura e tirando meio painel, o centro da foto cai no centro da cena.
     */
    :host {
      display: block;
      overflow: hidden;
      background-color: #e6d3b3;
      background-image: url('/assets/cena/entrar-claro.webp');
      background-repeat: no-repeat;
      background-size: auto 100%;
      background-position: calc(50% + 23dvh - min(230px, 22.5vw)) 50%;
    }

    :host-context(.t-dark) {
      background-color: #141110;
      background-image: url('/assets/cena/entrar-escuro.webp');
    }

    /* No celular a cena é uma faixa no topo, sem painel ao lado e com outro enquadramento. */
    @media (max-width: 959px) {
      :host {
        background-image: url('/assets/cena/entrar-claro-celular.webp');
        background-size: cover;
        background-position: 50% 50%;
      }

      :host-context(.t-dark) {
        background-image: url('/assets/cena/entrar-escuro-celular.webp');
      }
    }

    :host ::ng-deep canvas {
      opacity: 0;
      transition: opacity 0.4s ease-out;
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

  // O código da cena começa a baixar junto com a tela, sem esperar o primeiro quadro.
  private readonly library = import('./biblioteca-3d/library');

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
    const [{ mountLibrary }] = await Promise.all([this.library, Promise.race([fonts, timeout])]);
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
