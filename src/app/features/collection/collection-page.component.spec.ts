import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { polyfillDialog } from '../../../testing/dialog';
import { DOM_CASMURRO_ROW } from '../../../testing/entries';
import { FakeResponse, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { CollectionPageComponent } from './collection-page.component';

const FILM_ROW = {
  ...DOM_CASMURRO_ROW,
  id: 'entrada-2',
  status: 'quero',
  finished_on: null,
  rating: null,
  opinion: null,
  created_at: '2026-12-01T10:00:00Z',
  item: {
    ...DOM_CASMURRO_ROW.item,
    source: 'tmdb',
    external_id: '1',
    type: 'film',
    title: 'Bacurau',
  },
};

async function open(database: Record<string, FakeResponse>) {
  localStorage.clear();
  storeAnaSession();
  const fake = provideFakeSupabase({ profiles: { body: [] }, ...database });
  TestBed.configureTestingModule({
    providers: [provideRouter([]), fake.provider, { provide: LOCALE_ID, useValue: 'pt-BR' }],
  });
  const fixture = TestBed.createComponent(CollectionPageComponent);
  const page = fixture.nativeElement as HTMLElement;
  const text = () => page.textContent ?? '';
  return { fixture, page, text, requests: fake.requests };
}

describe('CollectionPageComponent', () => {
  beforeAll(() => {
    registerLocaleData(localePt);
    polyfillDialog();
  });

  it('acervo vazio leva para a busca', async () => {
    const { page, text } = await open({ 'GET collection_entries': { body: [] } });
    await vi.waitFor(() => expect(text()).toContain('Seu acervo está vazio'));
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/buscar');
    expect(page.querySelector('app-shelf')).toBeNull();
  });

  it('mostra o acervo real e filtra por situação', async () => {
    const { page, text, fixture } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW, FILM_ROW] },
    });
    await vi.waitFor(() => expect(page.querySelectorAll('ol li')).toHaveLength(2));
    expect(text()).toContain('1 livro e 1 filme');
    expect(page.querySelector('app-entry-card h2')?.textContent).toBe('Dom Casmurro');
    expect(page.querySelector('app-entry-card .genres')?.textContent).toBe('Ficção');
    expect(page.querySelector('ol')?.textContent).toContain('Quero ver');

    const status = page.querySelector<HTMLSelectElement>('.filters select')!;
    status.value = 'none';
    status.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('Nada no acervo com esses filtros.');
    page.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('edita pela ficha e remove depois de confirmar', async () => {
    const { page, text, fixture, requests } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
      'PATCH collection_entries': { body: { ...DOM_CASMURRO_ROW, opinion: 'Quarta leitura.' } },
      'DELETE collection_entries': { status: 204, body: null },
    });
    await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('dialog')).not.toBeNull());
    await fixture.whenStable();

    const opinion = page.querySelector<HTMLTextAreaElement>('#entry-opinion')!;
    expect(opinion.value).toBe('Terceira leitura.');
    expect(page.querySelector('#entry-finished')).toHaveProperty('value', '2026-11-12');
    opinion.value = 'Quarta leitura.';
    opinion.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(text()).toContain('15 de 500 caracteres');
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await vi.waitFor(() => expect(page.querySelector('dialog')).toBeNull());
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      opinion: 'Quarta leitura.',
      rating: 4.5,
    });
    await vi.waitFor(() => expect(text()).toContain('Quarta leitura.'));

    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('dialog .remove')).not.toBeNull());
    const remove = page.querySelector<HTMLButtonElement>('dialog .remove')!;
    remove.click();
    await fixture.whenStable();
    expect(remove.textContent).toContain('Confirmar remoção');
    expect(requests.some((r) => r.method === 'DELETE')).toBe(false);
    remove.click();
    await vi.waitFor(() => expect(text()).toContain('Seu acervo está vazio'));
    expect(text()).toContain('Dom Casmurro saiu do seu acervo.');
  });

  it('não aceita data de término depois de hoje', async () => {
    const { page, fixture, requests } = await open({
      'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
    });
    await vi.waitFor(() => expect(page.querySelector('app-entry-card')).not.toBeNull());
    page.querySelector<HTMLButtonElement>('app-entry-card .foot button')!.click();
    await vi.waitFor(() => expect(page.querySelector('#entry-finished')).not.toBeNull());
    const date = page.querySelector<HTMLInputElement>('#entry-finished')!;
    date.value = '2999-01-01';
    date.dispatchEvent(new Event('input'));
    page.querySelector<HTMLFormElement>('dialog form')!.requestSubmit();
    await fixture.whenStable();
    expect(page.querySelector('#entry-finished-error')?.textContent).toContain('depois de hoje');
    expect(date.getAttribute('aria-invalid')).toBe('true');
    expect(requests.some((r) => r.method === 'PATCH')).toBe(false);
  });
});
