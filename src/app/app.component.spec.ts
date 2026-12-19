import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';

describe('AppComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: appConfig.providers,
    });
  });

  it('mostra o nome do site', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toBe('AcervoBox');
  });

  it('usa o português do Brasil como idioma', () => {
    expect(TestBed.inject(LOCALE_ID)).toBe('pt-BR');
  });
});
