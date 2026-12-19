import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly themeLabel = computed(() =>
    this.theme.theme() === 'claro' ? 'Usar tema escuro' : 'Usar tema claro',
  );

  protected readonly links = [
    {
      path: '/buscar',
      label: 'Buscar',
      icon: 'M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L20 20',
    },
    {
      path: '/acervo',
      label: 'Meu acervo',
      icon: 'M5 4h3.5v16H5zM8.5 7H12v13H8.5zM13 5l3.4-.9L20 19l-3.4.9z',
    },
    {
      path: '/amigos',
      label: 'Amigos',
      icon: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.4-4 3-6 6.5-6s6.1 2 6.5 6M16 4.5a3.5 3.5 0 010 6.2M18 14.5c2 .8 3.2 2.6 3.5 5.5',
    },
  ];

  protected skipToContent(event: Event, content: HTMLElement): void {
    // Com <base href="/">, seguir a âncora sairia da página atual.
    event.preventDefault();
    content.focus();
  }
}
