import { CollectionEntry, ItemType } from '../../shared/models/collection-entry';

export type TypeFilter = 'all' | ItemType;
export type SortKey = 'finished' | 'rating' | 'title' | 'added';

export interface ShelfGroup {
  label: string;
  entries: CollectionEntry[];
}

/** Mais recentes primeiro; sem data de término vem antes de tudo. */
function byFinishedDesc(a: CollectionEntry, b: CollectionEntry): number {
  const left = a.finishedOn ?? '9999';
  const right = b.finishedOn ?? '9999';
  return right.localeCompare(left) || b.number - a.number;
}

const COMPARATORS: Record<SortKey, (a: CollectionEntry, b: CollectionEntry) => number> = {
  finished: byFinishedDesc,
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byFinishedDesc(a, b),
  title: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
  added: (a, b) => b.number - a.number,
};

export function filterEntries(entries: CollectionEntry[], type: TypeFilter): CollectionEntry[] {
  return type === 'all' ? entries : entries.filter((entry) => entry.type === type);
}

export function sortEntries(entries: CollectionEntry[], key: SortKey): CollectionEntry[] {
  return [...entries].sort(COMPARATORS[key]);
}

/** Separa o acervo por ano de término, como seções da estante. */
export function groupByYear(entries: CollectionEntry[]): ShelfGroup[] {
  const groups: ShelfGroup[] = [];
  for (const entry of sortEntries(entries, 'finished')) {
    const label = entry.finishedOn?.slice(0, 4) ?? 'Sem data';
    const last = groups.at(-1);
    if (last?.label === label) {
      last.entries.push(entry);
    } else {
      groups.push({ label, entries: [entry] });
    }
  }
  return groups;
}
