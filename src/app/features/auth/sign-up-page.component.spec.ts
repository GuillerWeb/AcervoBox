import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  ANA_SESSION,
  FakeResponse,
  authError,
  provideFakeSupabase,
} from '../../../testing/supabase';
import { SignUpPageComponent } from './sign-up-page.component';

async function setup(responses: Record<string, FakeResponse> = {}) {
  localStorage.clear();
  const fake = provideFakeSupabase({
    'rpc/username_available': { body: true },
    profiles: { body: null },
    ...responses,
  });
  TestBed.configureTestingModule({
    providers: [fake.provider, provideRouter([{ path: 'acervo', children: [] }])],
  });
  const fixture = TestBed.createComponent(SignUpPageComponent);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  document.body.append(page);
  const fill = (id: string, value: string) => {
    const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  };
  const submit = async () => {
    page.querySelector<HTMLButtonElement>('.submit')!.click();
    await fixture.whenStable();
  };
  const invalid = () => [...page.querySelectorAll('[aria-invalid=true]')].map((input) => input.id);
  return { fixture, page, fill, submit, invalid };
}

describe('SignUpPageComponent', () => {
  it('mostra o erro ao sair do campo preenchido, sem cobrar os que estão vazios', async () => {
    const { fixture, fill, invalid } = await setup();
    expect(invalid()).toEqual([]);
    fill('new-password', '1234567');
    await fixture.whenStable();
    expect(invalid()).toEqual(['new-password']);
  });

  it('ao enviar com erro, marca os campos e foca o primeiro', async () => {
    const { fill, submit, invalid } = await setup();
    fill('username', 'joão silva');
    fill('email', 'joao@exemplo.com');
    await submit();
    expect(invalid()).toEqual(['username', 'new-password']);
    expect(document.activeElement?.id).toBe('username');
  });

  const fillValid = (fill: (id: string, value: string) => void) => {
    fill('username', 'Joao_1');
    fill('email', 'joao@exemplo.com');
    fill('new-password', '12345678');
  };

  it('cria a conta e abre o acervo', async () => {
    const { fill, submit } = await setup({ signup: { body: ANA_SESSION } });
    fillValid(fill);
    await submit();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/acervo'));
  });

  it('avisa que o nome está em uso ao sair do campo', async () => {
    const { page, fill, invalid } = await setup({ 'rpc/username_available': { body: false } });
    fill('username', 'ana');
    await vi.waitFor(() => expect(invalid()).toEqual(['username']));
    expect(page.querySelector('#username-message')?.textContent).toContain('já está em uso');
  });

  it('marca o e-mail já cadastrado e libera o campo ao corrigir', async () => {
    const { fixture, page, fill, submit, invalid } = await setup({
      signup: authError(422, 'user_already_exists'),
    });
    fillValid(fill);
    await submit();
    await vi.waitFor(() => expect(invalid()).toEqual(['email']));
    expect(page.querySelector('#email-message')?.textContent).toContain('Já existe uma conta');
    expect(document.activeElement?.id).toBe('email');
    fill('email', 'joao2@exemplo.com');
    await fixture.whenStable();
    expect(invalid()).toEqual([]);
  });

  it('não aceita e-mail sem o domínio completo', async () => {
    const { fill, submit, invalid } = await setup();
    fillValid(fill);
    fill('email', 'joao@exemplo');
    await submit();
    expect(invalid()).toEqual(['email']);
  });
});
