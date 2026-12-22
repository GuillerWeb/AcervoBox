import { TestBed } from '@angular/core/testing';
import { ANA, FakeRequest, provideFakeSupabase, storeAnaSession } from '../../../testing/supabase';
import { AuthService } from '../auth/auth.service';
import { UsersService, normalizeTerm } from './users.service';

const BIA = { id: 'id-bia', username: 'bia', created_at: '2026-11-20T10:00:00Z' };
const CAIO = { id: 'id-caio', username: 'caio', created_at: '2026-12-05T10:00:00Z' };

async function setup(responses: Parameters<typeof provideFakeSupabase>[0]) {
  localStorage.clear();
  storeAnaSession();
  const fake = provideFakeSupabase(responses);
  TestBed.configureTestingModule({ providers: [fake.provider] });
  const auth = TestBed.inject(AuthService);
  await vi.waitFor(() => expect(auth.user()?.id).toBe(ANA.id));
  return { users: TestBed.inject(UsersService), requests: fake.requests };
}

describe('UsersService', () => {
  it('lista só os amigos, nos dois sentidos, com totais e últimos itens', async () => {
    const recent = (title: string, type = 'book') => ({ user_id: 'id-bia', item: { type, title } });
    const { users, requests } = await setup({
      friendships: {
        body: [
          { user_id: ANA.id, friend_id: 'id-bia' },
          { user_id: 'id-caio', friend_id: ANA.id },
        ],
      },
      profiles: { body: [BIA, CAIO] },
      user_stats: { body: [{ user_id: 'id-bia', total_books: 7, total_films: 1 }] },
      collection_entries: {
        body: [recent('Bacurau', 'film'), ...['A', 'B', 'C', 'D', 'E', 'F'].map((t) => recent(t))],
      },
    });

    const [bia, caio] = await users.friends();

    expect(bia).toMatchObject({ username: 'bia', books: 7, films: 1 });
    expect(bia.recent).toHaveLength(6);
    expect(bia.recent[0]).toEqual({ type: 'film', title: 'Bacurau' });
    expect(caio).toMatchObject({ username: 'caio', books: 0, films: 0, recent: [] });
    const profiles = requests.find(
      (r) => r.path.endsWith('profiles') && r.search.get('id')?.startsWith('in.'),
    );
    expect(profiles?.search.get('id')).toBe('in.(id-bia,id-caio)');
  });

  it('sem amizades, não consulta mais nada', async () => {
    const { users, requests } = await setup({ friendships: { body: [] }, profiles: { body: [] } });
    expect(await users.friends()).toEqual([]);
    expect(requests.some((r) => r.path.endsWith('user_stats'))).toBe(false);
  });

  it('procura pelo nome, sem quem entrou e com o _ literal', async () => {
    const { users, requests } = await setup({ profiles: { body: [CAIO] } });

    expect(await users.search(' Cai_O! ')).toEqual([
      { id: 'id-caio', username: 'caio', joinedAt: CAIO.created_at },
    ]);
    const query = [...requests].reverse().find((r) => r.search.has('username'));
    expect(query?.search.get('username')).toBe('ilike.%cai\\_o%');
    expect(query?.search.get('id')).toBe(`neq.${ANA.id}`);
    expect(await users.search('!!')).toEqual([]);
  });

  it('adiciona de uma vez', async () => {
    const { users, requests } = await setup({
      profiles: { body: [] },
      'POST friendships': { status: 201, body: null },
    });
    expect(await users.add('id-bia')).toBe(true);
    expect([...requests].reverse().find((r) => r.method === 'POST')?.body).toEqual({
      friend_id: 'id-bia',
    });
  });

  it('amizade que já existe também conta como feita', async () => {
    const { users } = await setup({
      profiles: { body: [] },
      'POST friendships': { status: 409, body: { code: '23505', message: 'duplicada' } },
    });
    expect(await users.add('id-bia')).toBe(true);
  });

  it('desfaz a amizade nos dois sentidos', async () => {
    const { users, requests } = await setup({
      profiles: { body: [] },
      'DELETE friendships': { status: 204, body: null },
    });
    expect(await users.remove('id-bia')).toBe(true);
    const removed = [...requests].reverse().find((r) => r.method === 'DELETE');
    expect(removed?.search.get('or')).toBe('(user_id.eq.id-bia,friend_id.eq.id-bia)');
  });

  it('diz se a pessoa do perfil já é amiga', async () => {
    const pairs = ({ search }: FakeRequest) =>
      search.get('or')?.includes('id-bia') ? [{ user_id: ANA.id }] : [];
    const profiles = ({ search }: FakeRequest) => {
      const name = search.get('username');
      if (name === 'eq.bia') return [BIA];
      if (name === 'eq.caio') return [CAIO];
      return [];
    };
    const { users } = await setup({ profiles: { body: profiles }, friendships: { body: pairs } });

    expect(await users.byUsername('Bia')).toMatchObject({ username: 'bia', isFriend: true });
    expect(await users.byUsername('caio')).toMatchObject({ username: 'caio', isFriend: false });
    expect(await users.byUsername('ninguem')).toBeNull();
  });

  it('o termo guarda só o que pode haver num nome', () => {
    expect(normalizeTerm('  Ana.Maria_1 ')).toBe('anamaria_1');
  });
});
