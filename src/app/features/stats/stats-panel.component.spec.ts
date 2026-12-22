import { TestBed } from '@angular/core/testing';
import { FakeResponse, provideFakeSupabase } from '../../../testing/supabase';
import { StatsPanelComponent, describeAverages } from './stats-panel.component';

async function render(database: Record<string, FakeResponse>) {
  const fake = provideFakeSupabase(database);
  TestBed.configureTestingModule({ providers: [fake.provider] });
  const fixture = TestBed.createComponent(StatsPanelComponent);
  fixture.componentRef.setInput('userId', 'id-ana');
  const panel = fixture.nativeElement as HTMLElement;
  const text = () => (panel.textContent ?? '').replace(/\s+/g, ' ');
  return { fixture, panel, text, requests: fake.requests };
}

describe('StatsPanelComponent', () => {
  it('mostra totais, médias, anos e notas', async () => {
    const { panel, text } = await render({
      user_stats: {
        body: {
          total_books: 3,
          total_films: 1,
          avg_rating: 4.25,
          avg_rating_books: 4.5,
          avg_rating_films: 3.5,
        },
      },
      user_items_per_year: {
        body: [
          { year: 2025, type: 'book', total: 1 },
          { year: 2026, type: 'book', total: 2 },
          { year: 2026, type: 'film', total: 1 },
        ],
      },
      user_rating_distribution: { body: [{ rating: 4.5, total: 2 }] },
    });

    await vi.waitFor(() => expect(text()).toContain('Nos livros a média é 4,5'));
    const totals = [...panel.querySelectorAll('.totals div')].map(
      (d) => `${d.querySelector('dt')?.textContent} ${d.querySelector('dd')?.textContent}`,
    );
    expect(totals).toEqual(['itens 4', 'livros 3', 'filme 1', 'de nota média 4,3']);
    const years = [...panel.querySelectorAll('.years tr')].map((row) =>
      [...row.children].map((cell) => cell.textContent?.trim()).join(' '),
    );
    expect(years).toEqual(['Ano Livros Filmes', '2025 1 0', '2026 2 1']);
    expect(panel.querySelectorAll('.ratings tr')).toHaveLength(11);
    // A nota mais dada (4,5, na segunda linha) enche a barra.
    const top = panel.querySelectorAll('.ratings tr')[1].querySelector<HTMLElement>('.bar span');
    expect(top?.style.width).toBe('100%');
  });

  it('sem datas nem notas, explica onde preencher', async () => {
    const { text } = await render({
      user_stats: { body: { total_books: 1, total_films: 0 } },
      user_items_per_year: { body: [] },
      user_rating_distribution: { body: [] },
    });
    await vi.waitFor(() => expect(text()).toContain('Nada com data de término ainda'));
    expect(text()).toContain('Nenhuma nota ainda');
    expect(text()).toContain('Nenhum item tem nota ainda.');
  });

  it('recarrega quando o acervo muda', async () => {
    const { fixture, text, requests } = await render({
      user_stats: { body: { total_books: 1, total_films: 0 } },
      user_items_per_year: { body: [] },
      user_rating_distribution: { body: [] },
    });
    fixture.componentRef.setInput('revision', 1);
    await vi.waitFor(() => expect(text()).toContain('livro'));
    expect(requests).toHaveLength(3);

    fixture.componentRef.setInput('revision', 2);
    await vi.waitFor(() => expect(requests).toHaveLength(6));
  });
});

describe('describeAverages', () => {
  const base = { books: 1, films: 1, average: 4, perYear: [], ratings: [] };
  it('fala só do tipo que tem nota', () => {
    expect(describeAverages({ ...base, averageBooks: null, averageFilms: 3 })).toBe(
      'Só os filmes têm nota até agora, com média 3,0.',
    );
  });
});
