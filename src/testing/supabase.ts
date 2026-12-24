import { Provider } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { Database } from '../app/core/supabase/database.types';
import { SessionStorage } from '../app/core/supabase/session-storage';
import { SESSION_KEY, SUPABASE } from '../app/core/supabase/supabase';

/** Resposta que depende do pedido, por exemplo do filtro `id=eq.…`. */
export type Reply = (request: FakeRequest) => unknown;

export interface FakeResponse {
  status?: number;
  body: unknown;
}

export interface FakeRequest {
  method: string;
  path: string;
  search: URLSearchParams;
  body: Record<string, unknown>;
}

export const ANA = { id: 'id-ana', email: 'ana@exemplo.com', identities: [{ id: '1' }] };

export const ANA_SESSION = {
  access_token: 'token-ana',
  refresh_token: 'renova-ana',
  token_type: 'bearer',
  expires_in: 3600,
  user: ANA,
};

/** Erro no formato do Supabase Auth. */
export const authError = (status: number, code: string): FakeResponse => ({
  status,
  body: { code, message: code },
});

/**
 * Cliente de verdade do Supabase, com a rede trocada por respostas prontas.
 * A chave é o fim do caminho: `rpc/username_available`, `signup`, `token`, `profiles`.
 * Com o método na frente (`POST items`), vale só para ele e tem preferência.
 */
export function provideFakeSupabase(responses: Record<string, FakeResponse>) {
  const requests: FakeRequest[] = [];
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init?.method ?? 'GET';
    const payload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    requests.push({ method, path: url.pathname, search: url.searchParams, body: payload });
    const matches = (key: string) => {
      const [verb, end] = key.includes(' ') ? key.split(' ') : [method, key];
      return verb === method && url.pathname.endsWith(end);
    };
    const keys = Object.keys(responses);
    const key =
      keys.find((key) => key.includes(' ') && matches(key)) ??
      keys.find((key) => !key.includes(' ') && matches(key));
    if (!key) throw new TypeError('Failed to fetch');
    const { status = 200, body } = responses[key];
    const answer =
      typeof body === 'function' ? (body as Reply)(requests[requests.length - 1]) : body;
    return new Response(status === 204 ? null : JSON.stringify(answer), {
      status,
      headers: { 'content-type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
    });
  };
  const provider: Provider = {
    provide: SUPABASE,
    useFactory: (storage: SessionStorage) =>
      createClient<Database>('https://teste.supabase.co', 'chave', {
        auth: {
          storage,
          storageKey: SESSION_KEY,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: fakeFetch },
      }),
    deps: [SessionStorage],
  };
  return { provider, requests, responses };
}

/** Deixa a Ana com a sessão salva, como se ela já tivesse entrado antes. */
export function storeAnaSession(): void {
  // Outro teste pode ter deixado a marca de sessão temporária, que faria ler o lugar errado.
  sessionStorage.clear();
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ ...ANA_SESSION, expires_at }));
}
