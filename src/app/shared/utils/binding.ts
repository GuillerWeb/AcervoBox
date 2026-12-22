import { ItemType } from '../models/collection-entry';

const BOOK_BINDINGS = ['wine', 'green', 'navy', 'brown', 'ochre', 'vellum'] as const;
const FILM_BINDINGS = ['reel', 'reel-wine', 'reel-blue'] as const;

export interface Binding {
  className: string;
  /** Altura da lombada em relação à prateleira, de 0 a 1. */
  height: number;
}

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) {
    value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619);
  }
  return (value ^ (value >>> 15)) >>> 0;
}

/** O mesmo título recebe sempre a mesma encadernação. */
export function bindingFor(item: { type: ItemType; title: string }): Binding {
  const seed = hash(item.title);
  const palette = item.type === 'book' ? BOOK_BINDINGS : FILM_BINDINGS;
  return {
    className: `binding-${palette[seed % palette.length]}`,
    // Caixas de filme têm altura padrão; livros variam.
    height: item.type === 'film' ? 0.84 : 0.8 + ((seed >>> 8) % 5) * 0.05,
  };
}
