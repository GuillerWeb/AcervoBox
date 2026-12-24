import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  ANA,
  ANA_SESSION,
  FakeResponse,
  authError,
  provideFakeSupabase,
} from '../../../testing/supabase';
import { SignInPageComponent } from './sign-in-page.component';

async function setup(responses: Record<string, FakeResponse> = {}) {
  localStorage.clear();
  sessionStorage.clear();
  const fake = provideFakeSupabase({ profiles: { body: null }, ...responses });
  TestBed.configureTestingModule({
    providers: [fake.provider, provideRouter([{ path: 'acervo', children: [] }])],
  });
  const fixture = TestBed.createComponent(SignInPageComponent);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  document.body.append(page);
  const signIn = async (email: string, password = '12345678') => {
    for (const [id, value] of Object.entries({ email, password })) {
      const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    page.querySelector<HTMLButtonElement>('.submit')!.click();
    await fixture.whenStable();
  };
  const emailMessage = () => page.querySelector('#email-message')?.textContent?.trim();
  return { page, signIn, emailMessage, requests: fake.requests };
}

describe('SignInPageComponent', () => {
  it.each([
    ['', 'Escreva seu e-mail.'],
    ['ana', 'Agora a entrada é pelo e-mail, não pelo nome de usuário.'],
    ['ana@exemplo', 'Escreva o e-mail completo, como ana@exemplo.com.'],
  ])('com "%s" no campo, avisa e não envia nada', async (email, message) => {
    const { page, signIn, emailMessage, requests } = await setup();
    await signIn(email);
    expect(emailMessage()).toBe(message);
    expect(page.querySelector('#email')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('email');
    expect(requests).toHaveLength(0);
  });

  it('entra com o e-mail e abre o acervo', async () => {
    const { signIn } = await setup({ token: { body: ANA_SESSION } });
    await signIn(ANA.email);
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/acervo'));
  });

  it('não diz se o erro foi no e-mail ou na senha', async () => {
    const { page, signIn } = await setup({ token: authError(400, 'invalid_credentials') });
    await signIn(ANA.email, 'errada');
    await vi.waitFor(() =>
      expect(page.querySelector('[role=status]')?.textContent?.trim()).toBe(
        'E-mail ou senha inválidos.',
      ),
    );
  });
});
