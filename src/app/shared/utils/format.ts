import { CollectionEntry, EntryStatus, ItemType } from '../models/collection-entry';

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

/** Ex.: "Ficção científica, ação e aventura". Mostra até três gêneros. */
export function describeGenres(genres: string[]): string {
  const [first, ...rest] = [...new Set(genres)].slice(0, 3);
  if (!first) return '';
  const others = rest.map((genre) => genre.charAt(0).toLocaleLowerCase('pt-BR') + genre.slice(1));
  return [first, ...others].join(', ').replace(/, ([^,]*)$/, ' e $1');
}

export function countLabel(total: number, singular: string, plural: string): string {
  return `${total} ${total === 1 ? singular : plural}`;
}

const STATUS_LABELS: Record<EntryStatus, [book: string, film: string, both: string]> = {
  quero: ['Quero ler', 'Quero ver', 'Quero ler ou ver'],
  em_andamento: ['Lendo', 'Vendo', 'Lendo ou vendo'],
  concluido: ['Lido', 'Visto', 'Lido ou visto'],
  abandonado: ['Abandonado', 'Abandonado', 'Abandonado'],
};

/** Ex.: "Quero ler" para livro, "Quero ver" para filme e "Quero ler ou ver" sem tipo. */
export function statusLabel(status: EntryStatus, type: ItemType | null): string {
  return STATUS_LABELS[status][type === 'book' ? 0 : type === 'film' ? 1 : 2];
}
