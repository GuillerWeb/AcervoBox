import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-search-page',
  template: `
    <section class="page simple">
      <h1>Buscar</h1>
      <p>A busca de livros e filmes ainda está em construção.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPageComponent {}
