/** Leva o foco ao primeiro campo com erro, depois que a tela mostrar as mensagens. */
export function focusFirstInvalid(form: EventTarget | null): void {
  if (!(form instanceof HTMLFormElement)) return;
  form.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
}
