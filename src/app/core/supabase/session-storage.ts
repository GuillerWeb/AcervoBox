import { Injectable } from '@angular/core';

const TEMPORARY_KEY = 'acervobox-sessao-temporaria';

/**
 * Guarda a sessão do Supabase. "Manter conectado" usa o localStorage; sem ele, a sessão
 * fica no sessionStorage e termina quando a aba é fechada.
 */
@Injectable({ providedIn: 'root' })
export class SessionStorage {
  // Usado se o navegador bloquear o armazenamento: a sessão vale até recarregar a página.
  private readonly memory = new Map<string, string>();

  /** Chamar antes de entrar: decide onde a próxima sessão será gravada. */
  remember(keep: boolean): void {
    try {
      if (keep) sessionStorage.removeItem(TEMPORARY_KEY);
      else sessionStorage.setItem(TEMPORARY_KEY, '1');
    } catch {
      // Armazenamento bloqueado: a sessão já fica só na memória.
    }
  }

  getItem(key: string): string | null {
    try {
      return this.area().getItem(key) ?? this.memory.get(key) ?? null;
    } catch {
      return this.memory.get(key) ?? null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      this.area().setItem(key, value);
      this.memory.delete(key);
    } catch {
      this.memory.set(key, value);
    }
  }

  removeItem(key: string): void {
    this.memory.delete(key);
    try {
      this.area().removeItem(key);
    } catch {
      // Armazenamento bloqueado: não há o que apagar.
    }
  }

  private area(): Storage {
    return sessionStorage.getItem(TEMPORARY_KEY) ? sessionStorage : localStorage;
  }
}
