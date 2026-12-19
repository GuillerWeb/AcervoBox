import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SignUpPageComponent } from './sign-up-page.component';

async function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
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

  it('aceita dados válidos', async () => {
    const { page, fill, submit, invalid } = await setup();
    fill('username', 'Joao_1');
    fill('email', 'joao@exemplo.com');
    fill('new-password', '12345678');
    await submit();
    expect(invalid()).toEqual([]);
    expect(page.querySelector('[role=status]')?.textContent).toContain('cadastro');
  });
});
