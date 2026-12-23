import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HOME } from '../../core/auth/auth.guard';
import { AuthService } from '../../core/auth/auth.service';
import { focusFirstInvalid } from './focus-invalid';

/** Tela aberta pelo link do e-mail: `/redefinir-senha?token_hash=…&type=recovery`. */
@Component({
  selector: 'app-new-password-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './new-password-page.component.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewPasswordPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly tokenHash =
    inject(ActivatedRoute).snapshot.queryParamMap.get('token_hash') ?? '';
  protected readonly form = inject(NonNullableFormBuilder).group({
    // As mesmas regras do cadastro (DEC-025).
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly pending = signal(false);
  /** O link venceu ou já foi usado: só resta pedir outro. */
  protected readonly expired = signal(false);
  protected readonly message = signal('');

  protected hasError(): boolean {
    const control = this.form.controls.password;
    return control.invalid && (this.submitted() || (control.touched && control.dirty));
  }

  protected async submit(event: Event): Promise<void> {
    if (this.pending()) return;
    this.submitted.set(true);
    this.message.set('');
    if (this.form.invalid) {
      focusFirstInvalid(event.target);
      return;
    }
    this.pending.set(true);
    const result = await this.auth.setNewPassword(this.tokenHash, this.form.getRawValue().password);
    this.pending.set(false);
    switch (result) {
      case 'ok':
        await this.router.navigateByUrl(HOME);
        return;
      case 'expired':
        this.expired.set(true);
        return;
      case 'same-password':
      case 'weak-password':
        this.form.controls.password.setErrors({ [result]: true });
        focusFirstInvalid(event.target);
        return;
      default:
        this.message.set('Não foi possível salvar a senha. Confira sua conexão e tente de novo.');
    }
  }
}
