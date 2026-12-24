// Aplica as migrações em um Postgres em memória e confere regras e permissões.
// Não toca no banco do Supabase.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const ANA = '00000000-0000-0000-0000-00000000000a';
const BIA = '00000000-0000-0000-0000-00000000000b';
const CAIO = '00000000-0000-0000-0000-00000000000d';
const migrations = new URL('../migrations/', import.meta.url);

// O mínimo do Supabase de que as migrações dependem. Os privilégios padrão são
// amplos de propósito, para provar que as migrações fecham o que não deve ficar aberto.
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text unique,
    raw_user_meta_data jsonb
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

let db;

async function as(role, userId, sql, params) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
    await tx.exec(`set local role ${role}`);
    return tx.query(sql, params);
  });
}
const ana = (sql, params) => as('authenticated', ANA, sql, params);
const bia = (sql, params) => as('authenticated', BIA, sql, params);
const caio = (sql, params) => as('authenticated', CAIO, sql, params);
const visitor = (sql, params) => as('anon', null, sql, params);

const signUp = (id, email, username) =>
  db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
    id,
    email,
    JSON.stringify(username === undefined ? {} : { username }),
  ]);

const DENIED = { code: '42501' };
const CHECK = { code: '23514' };
const UNIQUE = { code: '23505' };

let book;
let film;

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  await signUp(ANA, 'ana@exemplo.com', 'Ana_1');
  await signUp(BIA, 'bia@exemplo.com', 'bia');
  await signUp(CAIO, 'caio@exemplo.com', 'caio');

  const insertItem = `insert into public.items (type, source, external_id, title, year)
    values ($1, $2, $3, $4, $5) returning id`;
  book = (await ana(insertItem, ['book', 'google_books', 'b1', 'Dom Casmurro', 1899])).rows[0].id;
  film = (await bia(insertItem, ['film', 'tmdb', 'f1', 'Ran', 1985])).rows[0].id;

  const insertEntry = `insert into public.collection_entries (item_id, finished_on, rating)
    values ($1, $2, $3)`;
  await ana(insertEntry, [book, '2025-03-01', 4.5]);
  await ana(insertEntry, [film, '2026-01-10', 4]);
  await bia(insertEntry, [film, null, null]);
});

after(() => db?.close());

describe('cadastro', () => {
  test('cria o perfil com o nome em minúsculas', async () => {
    const { rows } = await ana('select username from public.profiles where id = $1', [ANA]);
    assert.deepEqual(rows, [{ username: 'ana_1' }]);
  });

  test('falha por inteiro com nome repetido, inválido ou ausente', async () => {
    const id = '00000000-0000-0000-0000-00000000000c';
    await assert.rejects(signUp(id, 'c@exemplo.com', 'BIA'), UNIQUE);
    await assert.rejects(signUp(id, 'c@exemplo.com', 'a b'), CHECK);
    await assert.rejects(signUp(id, 'c@exemplo.com'), { code: '23502' });
    const { rows } = await db.query('select id from auth.users where id = $1', [id]);
    assert.equal(rows.length, 0);
  });
});

describe('visitante', () => {
  test('não lê nenhuma tabela nem view', async () => {
    for (const name of [
      'profiles',
      'items',
      'collection_entries',
      'friendships',
      'user_stats',
      'user_items_per_year',
      'user_rating_distribution',
    ]) {
      await assert.rejects(visitor(`select * from public.${name}`), DENIED, name);
    }
  });

  test('consulta se o nome está livre', async () => {
    const free = 'select public.username_available($1) as free';
    assert.equal((await visitor(free, ['Bia'])).rows[0].free, false);
    assert.equal((await visitor(free, ['carla'])).rows[0].free, true);
  });

  test('não tem mais como descobrir o e-mail pelo nome de usuário', async () => {
    const { rows } = await db.query(
      "select proname from pg_proc where proname = 'email_for_username'",
    );
    assert.equal(rows.length, 0);
  });
});

describe('amizade', () => {
  const entriesOf = (reader, owner) =>
    reader('select id from public.collection_entries where user_id = $1', [owner]);

  test('sem amizade, ninguém vê o acervo nem as estatísticas do outro', async () => {
    assert.equal((await entriesOf(bia, ANA)).rows.length, 0);
    assert.equal((await entriesOf(ana, BIA)).rows.length, 0);
    const stats = await bia('select * from public.user_stats where user_id = $1', [ANA]);
    assert.equal(stats.rows.length, 0);
    assert.equal((await entriesOf(ana, ANA)).rows.length, 2);
  });

  test('quem adiciona confirma sozinho, e os dois passam a se ver', async () => {
    await bia('insert into public.friendships (friend_id) values ($1)', [ANA]);
    assert.equal((await entriesOf(bia, ANA)).rows.length, 2);
    assert.equal((await entriesOf(ana, BIA)).rows.length, 1);
    assert.equal((await entriesOf(caio, ANA)).rows.length, 0);
    // Os gráficos do amigo saem das mesmas views, com os mesmos números do dono.
    for (const view of ['user_stats', 'user_items_per_year', 'user_rating_distribution']) {
      const query = `select count(*)::int as n from public.${view} where user_id = $1`;
      const own = (await ana(query, [ANA])).rows[0].n;
      assert.ok(own > 0, view);
      assert.equal((await bia(query, [ANA])).rows[0].n, own, view);
      assert.equal((await caio(query, [ANA])).rows[0].n, 0, view);
    }
    const seen = await ana('select user_id from public.friendships');
    assert.deepEqual(seen.rows, [{ user_id: BIA }]);
    assert.equal((await caio('select * from public.friendships')).rows.length, 0);
  });

  test('recusa par repetido, invertido, consigo mesmo ou em nome de outra pessoa', async () => {
    const add = (who, friend) =>
      who('insert into public.friendships (friend_id) values ($1)', [friend]);
    await assert.rejects(add(bia, ANA), UNIQUE);
    await assert.rejects(add(ana, BIA), UNIQUE);
    await assert.rejects(add(caio, CAIO), CHECK);
    await assert.rejects(
      caio('insert into public.friendships (user_id, friend_id) values ($1, $2)', [ANA, CAIO]),
      DENIED,
    );
    await assert.rejects(caio('update public.friendships set friend_id = $1', [CAIO]), DENIED);
  });

  test('qualquer um dos dois desfaz, e quem está fora não', async () => {
    await ana('insert into public.friendships (friend_id) values ($1)', [CAIO]);
    assert.equal(
      (await bia('delete from public.friendships where friend_id = $1', [CAIO])).affectedRows,
      0,
    );
    assert.equal((await caio('delete from public.friendships')).affectedRows, 1);
    assert.equal((await entriesOf(caio, ANA)).rows.length, 0);
  });
});

describe('acervo', () => {
  test('ninguém altera, remove nem cria no acervo de outra pessoa', async () => {
    const update = await bia('update public.collection_entries set rating = 0 where user_id = $1', [
      ANA,
    ]);
    assert.equal(update.affectedRows, 0);
    const remove = await bia('delete from public.collection_entries where user_id = $1', [ANA]);
    assert.equal(remove.affectedRows, 0);
    await assert.rejects(
      bia('insert into public.collection_entries (user_id, item_id) values ($1, $2)', [ANA, book]),
      DENIED,
    );
    await assert.rejects(
      bia('update public.collection_entries set user_id = $1 where user_id = $2', [ANA, BIA]),
      DENIED,
    );
  });

  test('o dono edita e o updated_at muda', async () => {
    const { rows } = await ana(
      `update public.collection_entries set opinion = 'Gostei' where item_id = $1
       returning updated_at > created_at as changed`,
      [book],
    );
    assert.deepEqual(rows, [{ changed: true }]);
  });

  test('recusa item repetido, nota fora do passo e opinião longa', async () => {
    const set = (column, value) =>
      ana(`update public.collection_entries set ${column} = $1 where item_id = $2`, [value, book]);
    await assert.rejects(
      ana('insert into public.collection_entries (item_id) values ($1)', [book]),
      UNIQUE,
    );
    await assert.rejects(set('rating', 4.3), CHECK);
    await assert.rejects(set('rating', 5.5), CHECK);
    await assert.rejects(set('rating', -0.5), CHECK);
    await assert.rejects(set('opinion', 'a'.repeat(501)), CHECK);
    await assert.rejects(set('status', 'lendo'), CHECK);
    await set('opinion', 'ã'.repeat(500));
  });
});

describe('perfil e catálogo', () => {
  test('cada um troca só o próprio nome', async () => {
    const other = await bia(`update public.profiles set username = 'x_1' where id = $1`, [ANA]);
    assert.equal(other.affectedRows, 0);
    await assert.rejects(bia('update public.profiles set created_at = now()'), DENIED);
    await assert.rejects(bia('delete from public.profiles'), DENIED);
  });

  test('item repetido é ignorado, e o catálogo não pode ser alterado', async () => {
    const insert = `insert into public.items (type, source, external_id, title)
      values ('film', 'tmdb', 'f1', 'Outro título') on conflict (source, external_id)`;
    assert.equal((await ana(`${insert} do nothing`)).affectedRows, 0);
    await assert.rejects(ana(`${insert} do update set title = excluded.title`), DENIED);
    await assert.rejects(ana(`update public.items set title = 'x'`), DENIED);
    await assert.rejects(ana('delete from public.items'), DENIED);
  });

  test('a capa precisa ser https', async () => {
    const insert = `insert into public.items (type, source, external_id, title, cover_url)
      values ('book', 'open_library', $1, 'Teste', $2)`;
    await assert.rejects(ana(insert, ['o1', 'http://exemplo.com/a.jpg']), CHECK);
    await ana(insert, ['o2', 'https://exemplo.com/a.jpg']);
  });
});

describe('estatísticas', () => {
  test('somam por pessoa', async () => {
    const { rows } = await bia(
      `select total_items::int, total_books::int, total_films::int, avg_rating::float
       from public.user_stats where user_id = $1`,
      [ANA],
    );
    assert.deepEqual(rows, [{ total_items: 2, total_books: 1, total_films: 1, avg_rating: 4.25 }]);
  });

  test('usam o ano de término, não o de lançamento', async () => {
    const { rows } = await ana(
      'select user_id, year, type, total::int from public.user_items_per_year order by year',
    );
    assert.deepEqual(rows, [
      { user_id: ANA, year: 2025, type: 'book', total: 1 },
      { user_id: ANA, year: 2026, type: 'film', total: 1 },
    ]);
  });

  test('a distribuição ignora itens sem nota', async () => {
    const { rows } = await ana(
      'select rating::float, total::int from public.user_rating_distribution order by rating',
    );
    assert.deepEqual(rows, [
      { rating: 4, total: 1 },
      { rating: 4.5, total: 1 },
    ]);
  });
});

test('apagar o usuário apaga o perfil e o acervo, mas não o catálogo', async () => {
  await db.query('delete from auth.users where id = $1', [BIA]);
  const { rows } = await db.query(
    `select (select count(*)::int from public.collection_entries where user_id = $1) as entries,
            (select count(*)::int from public.profiles where id = $1) as profiles,
            (select count(*)::int from public.items where id = $2) as items`,
    [BIA, film],
  );
  assert.deepEqual(rows, [{ entries: 0, profiles: 0, items: 1 }]);
});
