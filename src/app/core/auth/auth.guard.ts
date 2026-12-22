import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const HOME = '/acervo';

/** Sem sessão, vai para a tela de entrar e guarda a página pedida. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (auth.session()) return true;
  const queryParams = state.url === HOME ? {} : { voltar: state.url };
  return router.createUrlTree(['/entrar'], { queryParams });
};

/** Quem já entrou não precisa das telas de entrar e de cadastro. */
export const guestGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.session() ? router.parseUrl(returnUrl(route.queryParamMap.get('voltar'))) : true;
};

/** Aceita só caminhos do próprio site. */
export function returnUrl(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) ? value : HOME;
}
