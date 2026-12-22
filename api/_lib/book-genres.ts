/**
 * Categorias principais do Google Books (a lista BISAC), em português.
 * O que não está aqui, como "England", não é gênero e fica de fora.
 */
const GENRES: Record<string, string> = {
  'Antiques & Collectibles': 'Antiguidades e colecionáveis',
  Architecture: 'Arquitetura',
  Art: 'Arte',
  Bibles: 'Bíblias',
  'Biography & Autobiography': 'Biografia',
  'Body, Mind & Spirit': 'Espiritualidade',
  'Business & Economics': 'Negócios e economia',
  'Comics & Graphic Novels': 'Quadrinhos',
  Computers: 'Computação',
  Cooking: 'Culinária',
  'Crafts & Hobbies': 'Artesanato',
  Design: 'Design',
  Drama: 'Teatro',
  Education: 'Educação',
  'Family & Relationships': 'Família e relacionamentos',
  Fiction: 'Ficção',
  'Foreign Language Study': 'Idiomas',
  'Games & Activities': 'Jogos',
  Gardening: 'Jardinagem',
  'Health & Fitness': 'Saúde',
  History: 'História',
  'House & Home': 'Casa',
  Humor: 'Humor',
  'Juvenile Fiction': 'Ficção infantojuvenil',
  'Juvenile Nonfiction': 'Não ficção infantojuvenil',
  'Language Arts & Disciplines': 'Linguística',
  Law: 'Direito',
  'Literary Collections': 'Coletânea literária',
  'Literary Criticism': 'Crítica literária',
  Mathematics: 'Matemática',
  Medical: 'Medicina',
  Music: 'Música',
  Nature: 'Natureza',
  'Performing Arts': 'Artes cênicas',
  Pets: 'Animais de estimação',
  Philosophy: 'Filosofia',
  Photography: 'Fotografia',
  Poetry: 'Poesia',
  'Political Science': 'Ciência política',
  Psychology: 'Psicologia',
  Reference: 'Referência',
  Religion: 'Religião',
  Science: 'Ciência',
  'Self-Help': 'Autoajuda',
  'Social Science': 'Ciências sociais',
  'Sports & Recreation': 'Esportes',
  'Study Aids': 'Material de estudo',
  'Technology & Engineering': 'Tecnologia e engenharia',
  Transportation: 'Transportes',
  Travel: 'Viagem',
  'True Crime': 'Crime real',
  'Young Adult Fiction': 'Ficção jovem adulta',
  'Young Adult Nonfiction': 'Não ficção jovem adulta',
};

const PORTUGUESE = new Set(Object.values(GENRES));

/** "Fiction / Classics" vira "Ficção". Aceita também o nome já em português. */
export function bookGenres(categories: string[] = []): string[] {
  const names = categories.map((category) => {
    const top = category.split('/')[0].trim();
    return GENRES[top] ?? (PORTUGUESE.has(top) ? top : null);
  });
  return [...new Set(names.filter((name) => name !== null))];
}
