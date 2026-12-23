import { Injectable, computed, inject, resource } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { SUPABASE } from '../supabase/supabase';
import {
  CollectionEntry,
  EntryInput,
  EntryStatus,
  ItemType,
  itemKey,
} from '../../shared/models/collection-entry';
import { ItemSource, SearchResult } from '../../shared/models/search-result';

export type SaveResult = 'ok' | 'duplicate' | 'failed';

const COLUMNS =
  'id, status, finished_on, rating, opinion, created_at, ' +
  'item:items!inner(source, external_id, type, title, creators, year, cover_url, genres)';

interface EntryRow {
  id: string;
  status: string | null;
  finished_on: string | null;
  rating: number | null;
  opinion: string | null;
  created_at: string;
  item: {
    source: string;
    external_id: string;
    type: string;
    title: string;
    creators: string[];
    year: number | null;
    cover_url: string | null;
    genres: string[];
  };
}

/** Acervo de quem entrou. Componentes usam este serviço, nunca o Supabase direto. */
@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly supabase = inject(SUPABASE);
  private readonly auth = inject(AuthService);

  private readonly rows = resource({
    params: () => this.auth.user()?.id,
    loader: ({ params }) => this.load(params),
  });

  readonly isLoading = this.rows.isLoading;
  readonly failed = computed(() => !!this.rows.error());
  /** Mais antigos primeiro; o número da ficha segue essa ordem. */
  readonly entries = computed<CollectionEntry[]>(() =>
    (this.rows.hasValue() ? this.rows.value() : []).map((row, index) => toEntry(row, index + 1)),
  );
  /** Entradas por `itemKey`, para a busca marcar o que já está no acervo. */
  readonly byItem = computed(() => new Map(this.entries().map((entry) => [itemKey(entry), entry])));

  /** Acervo de outra pessoa, só para ler. O RLS impede qualquer escrita nele. */
  async entriesOf(userId: string): Promise<CollectionEntry[]> {
    const rows = await this.load(userId);
    return rows.map((row, index) => toEntry(row, index + 1));
  }

  reload(): void {
    this.rows.reload();
  }

  async add(item: SearchResult, input: EntryInput): Promise<SaveResult> {
    // Sem `ignoreDuplicates`, o upsert tentaria um update, que o RLS de items não permite.
    const saved = await this.supabase.from('items').upsert(
      {
        type: item.type,
        source: item.source,
        external_id: item.externalId,
        title: item.title,
        original_title: item.originalTitle,
        creators: item.creators,
        year: item.year,
        cover_url: item.coverUrl,
        genres: item.genres,
      },
      { onConflict: 'source,external_id', ignoreDuplicates: true },
    );
    if (saved.error) return 'failed';
    const found = await this.supabase
      .from('items')
      .select('id')
      .eq('source', item.source)
      .eq('external_id', item.externalId)
      .single();
    if (found.error) return 'failed';

    const { data, error } = await this.supabase
      .from('collection_entries')
      .insert({ item_id: found.data.id, ...toColumns(input) })
      .select(COLUMNS)
      .single<EntryRow>();
    if (error) return error.code === '23505' ? 'duplicate' : 'failed';
    this.rows.update((rows) => [...(rows ?? []), data]);
    return 'ok';
  }

  async update(id: string, input: EntryInput): Promise<SaveResult> {
    const { data, error } = await this.supabase
      .from('collection_entries')
      .update(toColumns(input))
      .eq('id', id)
      .select(COLUMNS)
      .single<EntryRow>();
    if (error) return 'failed';
    this.rows.update((rows) => rows?.map((row) => (row.id === id ? data : row)));
    return 'ok';
  }

  async remove(id: string): Promise<SaveResult> {
    const { error } = await this.supabase.from('collection_entries').delete().eq('id', id);
    if (error) return 'failed';
    this.rows.update((rows) => rows?.filter((row) => row.id !== id));
    return 'ok';
  }

  private async load(userId: string): Promise<EntryRow[]> {
    const { data, error } = await this.supabase
      .from('collection_entries')
      .select(COLUMNS)
      .eq('user_id', userId)
      .order('created_at')
      .returns<EntryRow[]>();
    if (error) throw error;
    return data;
  }
}

function toColumns(input: EntryInput) {
  return {
    status: input.status,
    finished_on: input.finishedOn,
    rating: input.rating,
    opinion: input.opinion?.trim() || null,
  };
}

function toEntry(row: EntryRow, number: number): CollectionEntry {
  const { item } = row;
  return {
    id: row.id,
    number,
    source: item.source as ItemSource,
    externalId: item.external_id,
    type: item.type as ItemType,
    title: item.title,
    creators: item.creators,
    year: item.year,
    coverUrl: item.cover_url,
    genres: item.genres,
    status: row.status as EntryStatus | null,
    finishedOn: row.finished_on,
    rating: row.rating === null ? null : Number(row.rating),
    opinion: row.opinion,
    addedAt: row.created_at,
  };
}
