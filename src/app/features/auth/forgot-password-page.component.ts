import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, ResetRequestResult } from '../../core/auth/auth.service';
import { EMAIL_VALIDATORS } from './email-validators';
import { focusFirstInvalid } from './focus-invalid';

const MESSAGES: Record<Exclude<ResetRequestResult, 'ok'>, string> = {
  'rate-limited': 'Um link acabou de ser enviado. Espere um minuto antes de pedir outro.',
  failed: 'Não foi possível enviar o link. Confira sua conexão e tente de novo.',
};

@Component({
  selector: 'app-forgot-password-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password-page.component.html',
  styleUrl: './auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPageComponent {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly sentTitle = viewChild<ElementRef<HTMLElement>>('sentTitle');

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', EMAIL_VALIDATORS],
  });
  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  protected readonly sent = signal(false);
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
    const result = await this.auth.requestPasswordReset(this.form.getRawValue().email);
    if (result === 'ok') {
      this.sent.set(true);
      // O formulário some com o foco dentro; o título do aviso recebe o foco no lugar.
      afterNextRender(() => this.sentTitle()?.nativeElement.focus(), { injector: this.injector });
    } else {
      this.message.set(MESSAGES[result]);
    }
    this.pending.set(false);
  }
}
