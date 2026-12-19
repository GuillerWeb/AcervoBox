import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type Theme = 'claro' | 'escuro';

const STORAGE_KEY = 'acervobox-tema';
const DARK_CLASS = 't-dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  // O script do index.html já aplicou a classe com o tema salvo.
  private readonly current = signal<Theme>(
    this.root.classList.contains(DARK_CLASS) ? 'escuro' : 'claro',
  );

  readonly theme = this.current.asReadonly();

  toggle(): void {
    const next: Theme = this.current() === 'claro' ? 'escuro' : 'claro';
    this.current.set(next);
    this.root.classList.toggle(DARK_CLASS, next === 'escuro');
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sem acesso ao armazenamento, o tema vale só para esta visita.
    }
  }
}
