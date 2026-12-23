import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'acervo' },
  {
    // As telas de conta dividem o layout, para a cena 3D não recomeçar ao trocar entre elas.
    path: '',
    loadComponent: () =>
      import('./features/auth/auth-layout.component').then((m) => m.AuthLayoutComponent),
    children: [
      {
        path: 'entrar',
        canActivate: [guestGuard],
        title: 'Entrar | AcervoBox',
        loadComponent: () =>
          import('./features/auth/sign-in-page.component').then((m) => m.SignInPageComponent),
      },
      {
        path: 'cadastro',
        canActivate: [guestGuard],
        title: 'Criar conta | AcervoBox',
        loadComponent: () =>
          import('./features/auth/sign-up-page.component').then((m) => m.SignUpPageComponent),
      },
      {
        path: 'esqueci-senha',
        canActivate: [guestGuard],
        title: 'Esqueci a senha | AcervoBox',
        loadComponent: () =>
          import('./features/auth/forgot-password-page.component').then(
            (m) => m.ForgotPasswordPageComponent,
          ),
      },
      {
        // Sem a guarda de visitante: o link do e-mail também abre para quem já entrou.
        path: 'redefinir-senha',
        title: 'Nova senha | AcervoBox',
        loadComponent: () =>
          import('./features/auth/new-password-page.component').then(
            (m) => m.NewPasswordPageComponent,
          ),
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
