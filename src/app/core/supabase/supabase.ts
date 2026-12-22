import { InjectionToken, inject } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { Database } from './database.types';
import { SessionStorage } from './session-storage';

export const SESSION_KEY = 'acervobox-sessao';

/** Cliente único do Supabase. Só serviços o injetam; componentes usam os serviços. */
export const SUPABASE = new InjectionToken<SupabaseClient<Database>>('SUPABASE', {
  providedIn: 'root',
  factory: () =>
    createClient<Database>(environment.supabaseUrl, environment.supabasePublishableKey, {
      auth: {
        storage: inject(SessionStorage),
        storageKey: SESSION_KEY,
        // Nenhum fluxo do site entra por link, então um token na URL é ignorado.
        detectSessionInUrl: false,
      },
    }),
});
