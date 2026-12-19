import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';

describe('AppComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: appConfig.providers,
    });
  });

  it('marca no menu a página atual', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl('/amigos');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('nav [aria-current=page]')?.textContent).toContain('Amigos');
  });

  it('mostra a atribuição exigida pelo TMDB', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('footer')?.textContent).toContain('API do TMDB');
  });

  it('usa o português do Brasil como idioma', () => {
    expect(TestBed.inject(LOCALE_ID)).toBe('pt-BR');
  });
});
