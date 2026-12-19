import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { focusFirstInvalid } from './focus-invalid';

type Field = 'username' | 'email' | 'password';

@Component({
  selector: 'app-sign-up-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './sign-up-page.component.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPageComponent {
  protected readonly form = inject(NonNullableFormBuilder).group({
    // O banco grava em minúsculas; aqui as maiúsculas são aceitas e convertidas no envio.
    username: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]{3,20}$/i)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });
  protected readonly submitted = signal(false);
  protected readonly showPassword = signal(false);

  /** O erro aparece ao sair de um campo preenchido ou ao tentar enviar. */
  protected hasError(field: Field): boolean {
    const control = this.form.controls[field];
    return control.invalid && (this.submitted() || (control.touched && control.dirty));
  }

  protected submit(event: Event): void {
    this.submitted.set(true);
    if (this.form.invalid) focusFirstInvalid(event.target);
    // A criação da conta entra na etapa 5.
  }
}
