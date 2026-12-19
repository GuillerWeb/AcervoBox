import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { returnUrl } from '../../core/auth/auth.guard';
import { AuthService, SignUpResult } from '../../core/auth/auth.service';
import { focusFirstInvalid } from './focus-invalid';

type Field = 'username' | 'email' | 'password';

/** Respostas que apontam para um campo; as demais aparecem junto do botão. */
const FIELD_ERRORS: Partial<Record<SignUpResult, { field: Field; error: string }>> = {
  'username-taken': { field: 'username', error: 'taken' },
  'email-taken': { field: 'email', error: 'taken' },
  'email-invalid': { field: 'email', error: 'email' },
  'weak-password': { field: 'password', error: 'weak' },
};

const MESSAGES: Partial<Record<SignUpResult, string>> = {
  'confirm-email': 'Conta criada. Abra o link que enviamos ao seu e-mail e depois entre.',
  'rate-limited': 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  failed: 'Não foi possível criar a conta. Confira sua conexão e tente de novo.',
};

@Component({
  selector: 'app-sign-up-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './sign-up-page.component.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(NonNullableFormBuilder).group({
    // O banco grava em minúsculas; aqui as maiúsculas são aceitas e convertidas no envio.
    username: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]{3,20}$/i)]],
    // Validators.email aceita "ana@exemplo"; aqui o domínio precisa estar completo.
    email: ['', [Validators.required, Validators.email, Validators.pattern(/\.[^\s.@]{2,}\s*$/)]],
    // O Supabase não aceita senhas com mais de 72 caracteres.
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
  });
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly pending = signal(false);
  protected readonly message = signal('');
  /** Último nome consultado e a resposta. */
  private readonly checked = signal({ username: '', free: false });

  /** O erro aparece ao sair de um campo preenchido ou ao tentar enviar. */
  protected hasError(field: Field): boolean {
    const control = this.form.controls[field];
    return control.invalid && (this.submitted() || (control.touched && control.dirty));
  }

  protected isUsernameFree(): boolean {
    const { username, free } = this.checked();
    return free && username === this.form.controls.username.value;
  }

  /** Ao sair do campo, avisa se o nome está livre. O envio confere de novo. */
  protected async checkUsername(): Promise<void> {
    const control = this.form.controls.username;
    const username = control.value;
    if (control.invalid || this.pending() || this.isUsernameFree()) return;
    const free = await this.auth.isUsernameAvailable(username);
    if (control.value !== username || free === null) return;
    if (!free) control.setErrors({ taken: true });
    this.checked.set({ username, free });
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
    const result = await this.auth.signUp(this.form.getRawValue());
    if (result === 'ok') {
      await this.router.navigateByUrl(returnUrl(this.route.snapshot.queryParamMap.get('voltar')));
    } else {
      this.showError(result, event.target);
    }
    this.pending.set(false);
  }

  private showError(result: SignUpResult, form: EventTarget | null): void {
    this.message.set(MESSAGES[result] ?? '');
    const target = FIELD_ERRORS[result];
    if (!target) return;
    this.form.controls[target.field].setErrors({ [target.error]: true });
    if (form instanceof HTMLFormElement) {
      form.querySelector<HTMLInputElement>(`[formControlName=${target.field}]`)?.focus();
    }
  }
}
