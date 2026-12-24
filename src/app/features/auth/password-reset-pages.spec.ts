import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  ANA,
  ANA_SESSION,
  FakeResponse,
  authError,
  provideFakeSupabase,
} from '../../../testing/supabase';
import { ForgotPasswordPageComponent } from './forgot-password-page.component';
import { NewPasswordPageComponent } from './new-password-page.component';

async function setup<T>(component: Type<T>, responses: Record<string, FakeResponse>, url = '/') {
  localStorage.clear();
  sessionStorage.clear();
  const fake = provideFakeSupabase({ profiles: { body: null }, ...responses });
  TestBed.configureTestingModule({
    providers: [
      fake.provider,
      provideRouter([
        { path: 'acervo', children: [] },
        { path: 'redefinir-senha', component },
        { path: '**', component },
      ]),
    ],
  });
  await TestBed.inject(Router).navigateByUrl(url);
  const fixture = TestBed.createComponent(component);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  document.body.append(page);
  const fill = (id: string, value: string) => {
    const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    page.querySelector<HTMLButtonElement>('.submit')!.click();
    await fixture.whenStable();
  };
  return { fixture, page, fill, submit, requests: fake.requests };
}

describe('ForgotPasswordPageComponent', () => {
  it.each([
    ['', 'Escreva seu e-mail.'],
    ['ana', 'Escreva o e-mail completo, como ana@exemplo.com.'],
    ['ana@exemplo', 'Escreva o e-mail completo, como ana@exemplo.com.'],
  ])('com "%s" no campo, avisa e não envia nada', async (email, message) => {
    const { page, fill, submit, requests } = await setup(ForgotPasswordPageComponent, {});
    fill('email', email);
    await submit();
    expect(page.querySelector('#email')?.getAttribute('aria-invalid')).toBe('true');
    expect(page.querySelector('#email-message')?.textContent?.trim()).toBe(message);
    expect(requests).toHaveLength(0);
  });

  it('envia o link e mostra o mesmo aviso exista ou não a conta', async () => {
    const { fixture, page, fill, submit } = await setup(ForgotPasswordPageComponent, {
      recover: { body: {} },
    });
    fill('email', ANA.email);
    await submit();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('h1')?.textContent).toBe('Confira seu e-mail');
    });
    expect(page.textContent).toContain('Se houver uma conta com esse e-mail');
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('sent-title'));
  });

  it('avisa quando um link acabou de ser enviado', async () => {
    const { page, fill, submit } = await setup(ForgotPasswordPageComponent, {
      recover: authError(429, 'over_email_send_rate_limit'),
    });
    fill('email', ANA.email);
    await submit();
    expect(page.querySelector('[role=status]')?.textContent).toContain('Espere um minuto');
  });
});

describe('NewPasswordPageComponent', () => {
  const LINK = '/redefinir-senha?token_hash=codigo&type=recovery';

  it('sem o código do e-mail, oferece pedir um link novo', async () => {
    const { page } = await setup(NewPasswordPageComponent, {}, '/redefinir-senha');
    expect(page.querySelector('form')).toBeNull();
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/esqueci-senha');
  });

  it('salva a senha nova e abre o acervo', async () => {
    const { fill, submit } = await setup(
      NewPasswordPageComponent,
      { verify: { body: ANA_SESSION }, 'PUT user': { body: ANA } },
      LINK,
    );
    fill('new-password', 'senha-nova-1');
    await submit();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/acervo'));
  });

  it('marca a senha igual à atual e deixa tentar outra', async () => {
    const { fixture, page, fill, submit } = await setup(
      NewPasswordPageComponent,
      { verify: { body: ANA_SESSION }, 'PUT user': authError(422, 'same_password') },
      LINK,
    );
    fill('new-password', '12345678');
    await submit();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('#new-password-message')?.textContent).toContain(
        'já é a sua senha',
      );
    });
    expect(page.querySelector('#new-password')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('explica o link vencido', async () => {
    const { fixture, page, fill, submit } = await setup(
      NewPasswordPageComponent,
      { verify: authError(403, 'otp_expired') },
      LINK,
    );
    fill('new-password', 'senha-nova-1');
    await submit();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.textContent).toContain('venceu ou já foi usado');
    });
  });
});
