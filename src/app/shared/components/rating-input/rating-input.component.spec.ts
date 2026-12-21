import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RatingInputComponent } from './rating-input.component';

@Component({
  imports: [RatingInputComponent, ReactiveFormsModule],
  template: `<span id="rotulo">Nota</span>
    <app-rating-input [formControl]="rating" labelledBy="rotulo" />`,
})
class HostComponent {
  readonly rating = new FormControl<number | null>(null);
}

async function setUp(start: number | null) {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.rating.setValue(start);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const slider = element.querySelector<HTMLElement>('[role=slider]')!;
  const press = async (key: string) => {
    slider.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await fixture.whenStable();
  };
  return { fixture, element, slider, press, control: fixture.componentInstance.rating };
}

describe('RatingInputComponent', () => {
  it('anda de meia em meia estrela pelo teclado, entre 0 e 5', async () => {
    const { slider, press, control } = await setUp(null);
    expect(slider.getAttribute('aria-valuetext')).toBe('Sem nota');
    expect(slider.getAttribute('aria-labelledby')).toBe('rotulo');
    await press('ArrowRight');
    expect(control.value).toBe(0.5);
    await press('End');
    await press('ArrowRight');
    expect(control.value).toBe(5);
    await press('ArrowLeft');
    expect(control.value).toBe(4.5);
    expect(slider.getAttribute('aria-valuetext')).toBe('4,5 de 5');
    await press('Home');
    expect(control.value).toBe(0);
    await press('Delete');
    expect(control.value).toBeNull();
  });

  it('clicar na metade esquerda da estrela dá meia estrela', async () => {
    const { element, fixture, control } = await setUp(null);
    const third = element.querySelectorAll('svg')[2];
    third.getBoundingClientRect = () => new DOMRect(100, 0, 30, 30);
    third.dispatchEvent(new MouseEvent('click', { clientX: 105, bubbles: true }));
    expect(control.value).toBe(2.5);
    third.dispatchEvent(new MouseEvent('click', { clientX: 125, bubbles: true }));
    expect(control.value).toBe(3);
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('.clear')!.click();
    expect(control.value).toBeNull();
  });

  it('desabilitado, não muda', async () => {
    const { press, control, fixture } = await setUp(2);
    control.disable();
    await fixture.whenStable();
    await press('ArrowRight');
    expect(control.value).toBe(2);
  });
});
