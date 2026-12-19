import { CollectionEntry } from '../models/collection-entry';

const ratingFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatRating(rating: number): string {
  return ratingFormat.format(rating);
}

/** Ex.: "Filme de Orson Welles, 1941". */
export function describeItem(entry: Pick<CollectionEntry, 'type' | 'creators' | 'year'>): string {
  const kind = entry.type === 'book' ? 'Livro' : 'Filme';
  const by = entry.creators.length ? ` de ${entry.creators.join(' e ')}` : '';
  const year = entry.year === null ? '' : `, ${entry.year}`;
  return `${kind}${by}${year}`;
}

export function countLabel(total: number, singular: string, plural: string): string {
  return `${total} ${total === 1 ? singular : plural}`;
}
