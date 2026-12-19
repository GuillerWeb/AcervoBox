import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'acervo' },
  {
    path: 'acervo',
    title: 'Meu acervo | AcervoBox',
    loadComponent: () =>
      import('./features/collection/collection-page.component').then(
        (m) => m.CollectionPageComponent,
      ),
  },
  {
    path: 'buscar',
    title: 'Buscar | AcervoBox',
    loadComponent: () =>
      import('./features/search/search-page.component').then((m) => m.SearchPageComponent),
  },
  {
    path: 'amigos',
    title: 'Amigos | AcervoBox',
    loadComponent: () =>
      import('./features/users/users-page.component').then((m) => m.UsersPageComponent),
  },
  { path: '**', redirectTo: 'acervo' },
];
