import { CollectionEntry } from '../../shared/models/collection-entry';
import { CsvValue, toCsv } from '../../shared/utils/csv';
import { formatRating, statusLabel } from '../../shared/utils/format';

export const CSV_HEADERS = [
  'tipo',
  'titulo',
  'autor_ou_diretor',
  'ano',
  'status',
  'data_termino',
  'nota',
  'opiniao',
  'adicionado_em',
];

/** O acervo inteiro, na ordem em que os itens entraram (a do número da ficha). */
export function collectionCsv(entries: CollectionEntry[]): string {
  const rows = [...entries].sort((a, b) => a.number - b.number).map(toRow);
  return toCsv(CSV_HEADERS, rows);
}

/** Ex.: `acervobox-ana-2026-12-22.csv`, com a data de hoje no fuso de quem baixa. */
export function csvFileName(username: string | undefined, today = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const date = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  return `acervobox-${username ?? 'acervo'}-${date}.csv`;
}

function toRow(entry: CollectionEntry): CsvValue[] {
  return [
    entry.type === 'book' ? 'Livro' : 'Filme',
    entry.title,
    entry.creators.join(', ') || null,
    entry.year,
    entry.status ? statusLabel(entry.status, entry.type) : null,
    entry.finishedOn ? isoToBrazilian(entry.finishedOn) : null,
    entry.rating === null ? null : formatRating(entry.rating),
    entry.opinion,
    addedOn(entry.addedAt),
  ];
}

/** "2026-12-20" vira "20/12/2026", sem passar por `Date` (que mudaria o dia pelo fuso). */
function isoToBrazilian(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

/** Dia em que o item entrou, no fuso de quem baixa. */
function addedOn(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString('pt-BR');
}
