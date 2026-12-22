import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { SUPABASE } from '../supabase/supabase';
import { ItemType } from '../../shared/models/collection-entry';

export interface Person {
  id: string;
  username: string;
  /** Data de criação da conta (ISO). */
  joinedAt: string;
}

export interface Friend extends Person {
  books: number;
  films: number;
  /** Itens mais recentes, do último para o mais antigo. */
  recent: { type: ItemType; title: string }[];
}

export interface FriendProfile extends Person {
  /** Só amigos veem o acervo um do outro (DEC-032). */
  isFriend: boolean;
}

const RECENT = 6;
/** Basta para um grupo pequeno de amigos; o resto não aparece na prévia. */
const RECENT_LIMIT = 400;
const SEARCH_LIMIT = 20;

/** Perfis e amizades. A busca vê todos os nomes; o acervo, só o dos amigos (RLS). */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly supabase = inject(SUPABASE);
  private readonly auth = inject(AuthService);

  /** Amigos de quem entrou, em ordem alfabética. */
  async friends(): Promise<Friend[]> {
    const me = this.auth.user()?.id;
    // O RLS só devolve as amizades de quem entrou, nos dois sentidos.
    const pairs = await this.supabase.from('friendships').select('user_id, friend_id');
    if (pairs.error) throw pairs.error;
    const ids = pairs.data.map((pair) => (pair.user_id === me ? pair.friend_id : pair.user_id));
    if (!ids.length) return [];

    const [profiles, stats, recent] = await Promise.all([
      this.supabase
        .from('profiles')
        .select('id, username, created_at')
        .in('id', ids)
        .order('username'),
      this.supabase
        .from('user_stats')
        .select('user_id, total_books, total_films')
        .in('user_id', ids),
      this.supabase
        .from('collection_entries')
        .select('user_id, item:items!inner(type, title)')
        .in('user_id', ids)
        .order('created_at', { ascending: false })
        .limit(RECENT_LIMIT)
        .returns<{ user_id: string; item: { type: string; title: string } }[]>(),
    ]);
    if (profiles.error || stats.error || recent.error) {
      throw profiles.error ?? stats.error ?? recent.error;
    }

    const totals = new Map(stats.data.map((row) => [row.user_id, row]));
    const latest = new Map<string, Friend['recent']>();
    for (const { user_id, item } of recent.data) {
      const items = latest.get(user_id) ?? [];
      if (items.length < RECENT) items.push({ type: item.type as ItemType, title: item.title });
      latest.set(user_id, items);
    }
    return profiles.data.map((profile) => ({
      ...toPerson(profile),
      books: totals.get(profile.id)?.total_books ?? 0,
      films: totals.get(profile.id)?.total_films ?? 0,
      recent: latest.get(profile.id) ?? [],
    }));
  }

  /** Pessoas cujo nome contém o texto, sem incluir quem entrou. */
  async search(text: string): Promise<Person[]> {
    const term = normalizeTerm(text);
    if (!term) return [];
    // `_` é curinga no ilike; com a barra, vale como o caractere.
    let query = this.supabase
      .from('profiles')
      .select('id, username, created_at')
      .ilike('username', `%${term.replace(/_/g, '\\_')}%`)
      .order('username')
      .limit(SEARCH_LIMIT);
    const me = this.auth.user()?.id;
    if (me) query = query.neq('id', me);
    const { data, error } = await query;
    if (error) throw error;
    return data.map(toPerson);
  }

  /** Vale na hora para os dois. Se a amizade já existe, também dá certo. */
  async add(friendId: string): Promise<boolean> {
    const { error } = await this.supabase.from('friendships').insert({ friend_id: friendId });
    return !error || error.code === '23505';
  }

  async remove(friendId: string): Promise<boolean> {
    // O RLS limita às amizades de quem entrou; o filtro escolhe a com essa pessoa.
    const { error } = await this.supabase
      .from('friendships')
      .delete()
      .or(`user_id.eq.${friendId},friend_id.eq.${friendId}`);
    return !error;
  }

  /** `null` quando ninguém tem esse nome. */
  async byUsername(username: string): Promise<FriendProfile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('id, username, created_at')
      .eq('username', username.toLowerCase())
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const pair = await this.supabase
      .from('friendships')
      .select('user_id')
      .or(`user_id.eq.${data.id},friend_id.eq.${data.id}`)
      .limit(1);
    if (pair.error) throw pair.error;
    return { ...toPerson(data), isFriend: pair.data.length > 0 };
  }
}

/** Só o que pode existir num nome de usuário: letras minúsculas, números e `_`. */
export function normalizeTerm(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

function toPerson(row: { id: string; username: string; created_at: string }): Person {
  return { id: row.id, username: row.username, joinedAt: row.created_at };
}
