import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggleComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** O acervo de um amigo fica "dentro" de Amigos no menu. */
  protected readonly onFriendPage = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/u/')),
    ),
    { initialValue: this.router.url.startsWith('/u/') },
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

  constructor() {
    // Vale para o botão Sair, para a saída feita em outra aba e para a sessão que expirou.
    effect(() => {
      if (!this.auth.session()) void this.router.navigateByUrl('/entrar');
    });
  }

  protected skipToContent(event: Event, content: HTMLElement): void {
    // Com <base href="/">, seguir a âncora sairia da página atual.
    event.preventDefault();
    content.focus();
  }
}
