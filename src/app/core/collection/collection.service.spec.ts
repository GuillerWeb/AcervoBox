import { TestBed } from '@angular/core/testing';
import { DOM_CASMURRO_ROW } from '../../../testing/entries';
import { FakeResponse, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { SearchResult } from '../../shared/models/search-result';
import { CollectionService } from './collection.service';

const VIDAS_SECAS: SearchResult = {
  type: 'book',
  source: 'google_books',
  externalId: 'g2',
  title: 'Vidas Secas',
  originalTitle: null,
  creators: ['Graciliano Ramos'],
  year: 1938,
  coverUrl: 'https://books.google.com/c?id=g2',
  genres: ['Ficção'],
};

const VIDAS_SECAS_ROW = {
  ...DOM_CASMURRO_ROW,
  id: 'entrada-2',
  status: 'quero',
  finished_on: null,
  rating: null,
  opinion: null,
  created_at: '2026-12-01T10:00:00Z',
  item: { ...DOM_CASMURRO_ROW.item, external_id: 'g2', title: 'Vidas Secas' },
};

async function setUp(responses: Record<string, FakeResponse>) {
  localStorage.clear();
  storeAnaSession();
  const fake = provideFakeSupabase({
    profiles: { body: [] },
    'GET collection_entries': { body: [DOM_CASMURRO_ROW] },
    ...responses,
  });
  TestBed.configureTestingModule({ providers: [fake.provider] });
  const service = TestBed.inject(CollectionService);
  await vi.waitFor(() => expect(service.entries()).toHaveLength(1));
  return { service, requests: fake.requests };
}

const EMPTY_INPUT = { status: null, finishedOn: null, rating: null, opinion: null };

describe('CollectionService', () => {
  it('carrega o acervo de quem entrou, com número de ficha e item', async () => {
    const { service, requests } = await setUp({});
    expect(service.entries()[0]).toMatchObject({
      id: 'entrada-1',
      number: 1,
      source: 'google_books',
      externalId: 'g1',
      title: 'Dom Casmurro',
      rating: 4.5,
      status: 'concluido',
    });
    expect(requests.find((r) => r.path.endsWith('collection_entries'))?.search.get('user_id')).toBe(
      'eq.id-ana',
    );
    expect(service.byItem().has('google_books:g1')).toBe(true);
  });

  it('adiciona: grava o item sem atualizar o que já existe e cria a entrada', async () => {
    const { service, requests } = await setUp({
      'POST items': { status: 201, body: null },
      'GET items': { body: { id: 'item-2' } },
      'POST collection_entries': { status: 201, body: VIDAS_SECAS_ROW },
    });
    const result = await service.add(VIDAS_SECAS, {
      ...EMPTY_INPUT,
      status: 'quero',
      opinion: '  ',
    });
    expect(result).toBe('ok');

    const item = requests.find((r) => r.method === 'POST' && r.path.endsWith('items'))!;
    expect(item.search.get('on_conflict')).toBe('source,external_id');
    expect(item.body).toMatchObject({
      source: 'google_books',
      external_id: 'g2',
      genres: ['Ficção'],
    });
    const entry = requests.find(
      (r) => r.method === 'POST' && r.path.endsWith('collection_entries'),
    )!;
    expect(entry.body).toEqual({
      item_id: 'item-2',
      status: 'quero',
      finished_on: null,
      rating: null,
      opinion: null,
    });
    expect(service.entries().map((e) => [e.number, e.title])).toEqual([
      [1, 'Dom Casmurro'],
      [2, 'Vidas Secas'],
    ]);
  });

  it('avisa quando o item já está no acervo', async () => {
    const { service } = await setUp({
      'POST items': { status: 201, body: null },
      'GET items': { body: { id: 'item-1' } },
      'POST collection_entries': { status: 409, body: { code: '23505', message: 'duplicate' } },
    });
    expect(await service.add(VIDAS_SECAS, EMPTY_INPUT)).toBe('duplicate');
    expect(service.entries()).toHaveLength(1);
  });

  it('edita e remove sem recarregar a lista', async () => {
    const edited = { ...DOM_CASMURRO_ROW, rating: 5 };
    const { service, requests } = await setUp({
      'PATCH collection_entries': { body: edited },
      'DELETE collection_entries': { status: 204, body: null },
    });
    expect(await service.update('entrada-1', { ...EMPTY_INPUT, rating: 5 })).toBe('ok');
    expect(service.entries()[0].rating).toBe(5);
    expect(await service.remove('entrada-1')).toBe('ok');
    expect(service.entries()).toEqual([]);
    const removal = requests.find((r) => r.method === 'DELETE')!;
    expect(removal.search.get('id')).toBe('eq.entrada-1');
    expect(
      requests.filter((r) => r.method === 'GET' && r.path.endsWith('collection_entries')),
    ).toHaveLength(1);
  });

  it('sem conexão, informa a falha', async () => {
    const { service } = await setUp({});
    expect(await service.add(VIDAS_SECAS, EMPTY_INPUT)).toBe('failed');
  });
});
