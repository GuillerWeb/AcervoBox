import { Validators } from '@angular/forms';

/**
 * Regra de e-mail das telas de conta. `Validators.email` aceita "ana@exemplo"; aqui o
 * domínio precisa estar completo.
 */
export const EMAIL_VALIDATORS = [
  Validators.required,
  Validators.email,
  Validators.pattern(/\.[^\s.@]{2,}\s*$/),
];
