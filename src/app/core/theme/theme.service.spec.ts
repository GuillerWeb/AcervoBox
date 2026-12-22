import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;

  beforeEach(() => {
    root.classList.remove('t-dark');
    localStorage.clear();
  });

  it('alterna a classe e salva a escolha', () => {
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('claro');

    service.toggle();
    expect(service.theme()).toBe('escuro');
    expect(root.classList.contains('t-dark')).toBe(true);
    expect(localStorage.getItem('acervobox-tema')).toBe('escuro');

    service.toggle();
    expect(root.classList.contains('t-dark')).toBe(false);
  });

  it('parte do tema já aplicado na página', () => {
    root.classList.add('t-dark');
    expect(TestBed.inject(ThemeService).theme()).toBe('escuro');
  });
});
