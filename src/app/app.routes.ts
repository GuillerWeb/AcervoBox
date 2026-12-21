import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'acervo' },
  {
    // As duas telas dividem o layout, para a cena 3D não recomeçar ao trocar de uma para a outra.
    path: '',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/auth-layout.component').then((m) => m.AuthLayoutComponent),
    children: [
      {
        path: 'entrar',
        title: 'Entrar | AcervoBox',
        loadComponent: () =>
          import('./features/auth/sign-in-page.component').then((m) => m.SignInPageComponent),
      },
      {
        path: 'cadastro',
        title: 'Criar conta | AcervoBox',
        loadComponent: () =>
          import('./features/auth/sign-up-page.component').then((m) => m.SignUpPageComponent),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell.component').then((m) => m.ShellComponent),
    children: [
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
        path: 'u/:username',
        title: (route) => `Acervo de ${route.paramMap.get('username')} | AcervoBox`,
        loadComponent: () =>
          import('./features/collection/collection-page.component').then(
            (m) => m.CollectionPageComponent,
          ),
      },
      {
        path: 'amigos',
        title: 'Amigos | AcervoBox',
        loadComponent: () =>
          import('./features/users/users-page.component').then((m) => m.UsersPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'acervo' },
];
