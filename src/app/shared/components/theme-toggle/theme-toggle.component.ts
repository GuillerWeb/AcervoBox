import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ThemeService } from '../../../core/theme/theme.service';

@Component({
  selector: 'app-theme-toggle',
  template: `
    <button type="button" [attr.aria-label]="label()" [title]="label()" (click)="theme.toggle()">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.5 4h7l3.5 9H5zM12 13v7M8 20h8" />
        @if (theme.theme() === 'escuro') {
          <path d="M5.5 16L4 18M18.5 16l1.5 2" />
        }
      </svg>
    </button>
  `,
  styleUrl: './theme-toggle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggleComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly label = computed(() =>
    this.theme.theme() === 'claro' ? 'Usar tema escuro' : 'Usar tema claro',
  );
}
