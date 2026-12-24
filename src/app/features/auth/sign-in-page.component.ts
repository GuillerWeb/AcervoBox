import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { returnUrl } from '../../core/auth/auth.guard';
import { AuthService, SignInResult } from '../../core/auth/auth.service';
import { EMAIL_VALIDATORS } from './email-validators';
import { focusFirstInvalid } from './focus-invalid';

const MESSAGES: Record<Exclude<SignInResult, 'ok'>, string> = {
  invalid: 'E-mail ou senha inválidos.',
  'rate-limited': 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  failed: 'Não foi possível entrar. Confira sua conexão e tente de novo.',
};

@Component({
  selector: 'app-sign-in-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './sign-in-page.component.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', EMAIL_VALIDATORS],
    password: ['', Validators.required],
    keepSignedIn: [true],
  });
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly pending = signal(false);
  protected readonly message = signal('');

  protected async submit(event: Event): Promise<void> {
    if (this.pending()) return;
    this.submitted.set(true);
    this.message.set('');
    if (this.form.invalid) {
      focusFirstInvalid(event.target);
      return;
    }
    this.pending.set(true);
    const { email, password, keepSignedIn } = this.form.getRawValue();
    const result = await this.auth.signIn(email, password, keepSignedIn);
    if (result === 'ok') {
      await this.router.navigateByUrl(returnUrl(this.route.snapshot.queryParamMap.get('voltar')));
    } else {
      this.message.set(MESSAGES[result]);
    }
    this.pending.set(false);
  }
}
