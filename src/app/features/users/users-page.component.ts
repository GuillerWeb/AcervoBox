import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Person, UsersService, normalizeTerm } from '../../core/users/users.service';
import { ConfirmButtonComponent } from '../../shared/components/confirm-button/confirm-button.component';
import { bindingFor } from '../../shared/utils/binding';
import { countLabel } from '../../shared/utils/format';

@Component({
  selector: 'app-users-page',
  imports: [ConfirmButtonComponent, DatePipe, RouterLink],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPageComponent {
  private readonly users = inject(UsersService);
  private readonly auth = inject(AuthService);
  /** Espera a sessão: a lista depende de quem entrou. */
  private readonly list = resource({
    params: () => this.auth.user()?.id,
    loader: () => this.users.friends(),
  });

  /** Texto procurado; só muda ao enviar a busca. */
  protected readonly term = signal('');
  private readonly found = resource({
    params: () => this.term() || undefined,
    loader: ({ params }) => this.users.search(params),
  });

  protected readonly adding = signal<string | null>(null);
  protected readonly addFailed = signal<string | null>(null);
  /** Aviso lido pelo leitor de tela depois de adicionar. */
  protected readonly announcement = signal('');

  protected readonly isLoading = this.list.isLoading;
  protected readonly failed = computed(() => this.list.error() !== undefined);

  private readonly friendIds = computed(
    () => new Set(this.list.hasValue() ? this.list.value().map((friend) => friend.id) : []),
  );

  protected readonly friends = computed(() =>
    (this.list.hasValue() ? this.list.value() : []).map((friend) => ({
      ...friend,
      summary: summarize(friend.books, friend.films),
      spines: friend.recent.map((item) => ({ ...item, ...bindingFor(item) })),
    })),
  );

  protected readonly searching = this.found.isLoading;
  protected readonly searchFailed = computed(() => this.found.error() !== undefined);
  protected readonly results = computed(() =>
    (this.found.hasValue() ? this.found.value() : []).map((person) => ({
      ...person,
      isFriend: this.friendIds().has(person.id),
    })),
  );

  protected search(event: Event, field: HTMLInputElement): void {
    event.preventDefault();
    const term = normalizeTerm(field.value);
    this.addFailed.set(null);
    if (term === this.term()) this.found.reload();
    else this.term.set(term);
  }

  protected async add(person: Person): Promise<void> {
    this.adding.set(person.id);
    this.addFailed.set(null);
    const ok = await this.users.add(person.id);
    this.adding.set(null);
    if (!ok) {
      this.addFailed.set(person.id);
      return;
    }
    this.announcement.set(`${person.username} entrou na sua lista de amigos.`);
    this.list.reload();
  }

  protected retry(): void {
    this.list.reload();
  }
}

function summarize(books: number, films: number): string {
  if (!books && !films) return 'Ainda não guardou nada.';
  const parts = [
    books ? countLabel(books, 'livro', 'livros') : '',
    films ? countLabel(films, 'filme', 'filmes') : '',
  ].filter(Boolean);
  return `${parts.join(' e ')} no acervo.`;
}
