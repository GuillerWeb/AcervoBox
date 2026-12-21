import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CollectionService, SaveResult } from '../../../core/collection/collection.service';
import { CoverImageComponent } from '../../../shared/components/cover-image/cover-image.component';
import { RatingInputComponent } from '../../../shared/components/rating-input/rating-input.component';
import { CollectionEntry, EntryInput, EntryStatus } from '../../../shared/models/collection-entry';
import { SearchResult } from '../../../shared/models/search-result';
import { describeGenres, describeItem, statusLabel } from '../../../shared/utils/format';

export type EntryTarget =
  { kind: 'add'; item: SearchResult } | { kind: 'edit'; entry: CollectionEntry };

export type EntryOutcome = 'saved' | 'removed' | 'cancelled';

const OPINION_MAX = 500;
const STATUSES: EntryStatus[] = ['quero', 'em_andamento', 'concluido', 'abandonado'];

const ERRORS: Record<Exclude<SaveResult, 'ok'>, string> = {
  duplicate: 'Este item já está no seu acervo.',
  failed: 'Não deu para salvar. Confira sua conexão e tente de novo.',
};

/** Ficha para adicionar um item ao acervo ou editar o que já está nele. */
@Component({
  selector: 'app-entry-dialog',
  imports: [CoverImageComponent, RatingInputComponent, ReactiveFormsModule],
  templateUrl: './entry-dialog.component.html',
  styleUrl: './entry-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryDialogComponent {
  readonly target = input.required<EntryTarget>();
  readonly closed = output<EntryOutcome>();

  private readonly collection = inject(CollectionService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private outcome: EntryOutcome = 'cancelled';

  protected readonly today = formatDate(new Date(), 'yyyy-MM-dd', inject(LOCALE_ID));
  protected readonly opinionMax = OPINION_MAX;

  protected readonly form = inject(NonNullableFormBuilder).group({
    status: '' as EntryStatus | '',
    finishedOn: [
      '',
      (control: AbstractControl<string>) => (control.value > this.today ? { future: true } : null),
    ],
    rating: null as number | null,
    opinion: '',
  });

  protected readonly item = computed(() => {
    const target = this.target();
    return target.kind === 'add' ? target.item : target.entry;
  });
  protected readonly description = computed(() => describeItem(this.item()));
  protected readonly genres = computed(() => describeGenres(this.item().genres));
  protected readonly statusOptions = computed(() =>
    STATUSES.map((value) => ({ value, label: statusLabel(value, this.item().type) })),
  );
  protected readonly isEdit = computed(() => this.target().kind === 'edit');

  private readonly opinion = toSignal(this.form.controls.opinion.valueChanges, {
    initialValue: '',
  });
  protected readonly opinionLength = computed(() => this.opinion().length);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly confirmingRemoval = signal(false);
  protected readonly dateInvalid = signal(false);

  constructor() {
    afterNextRender(() => {
      const target = this.target();
      if (target.kind === 'edit') {
        const { status, finishedOn, rating, opinion } = target.entry;
        this.form.setValue({
          status: status ?? '',
          finishedOn: finishedOn ?? '',
          rating,
          opinion: opinion ?? '',
        });
      }
      this.dialog().nativeElement.showModal();
    });
  }

  protected setToday(): void {
    this.form.controls.finishedOn.setValue(this.today);
    this.dateInvalid.set(false);
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.dateInvalid.set(this.form.controls.finishedOn.invalid);
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    const input: EntryInput = {
      status: value.status || null,
      finishedOn: value.finishedOn || null,
      rating: value.rating,
      opinion: value.opinion.trim() || null,
    };
    const target = this.target();
    await this.run('saved', () =>
      target.kind === 'add'
        ? this.collection.add(target.item, input)
        : this.collection.update(target.entry.id, input),
    );
  }

  protected async remove(): Promise<void> {
    const target = this.target();
    if (target.kind !== 'edit' || this.saving()) return;
    if (!this.confirmingRemoval()) {
      this.confirmingRemoval.set(true);
      return;
    }
    await this.run('removed', () => this.collection.remove(target.entry.id));
  }

  protected cancel(): void {
    this.dialog().nativeElement.close();
  }

  /** Esc, o botão Cancelar e o fim de um salvamento passam por aqui. */
  protected onClose(): void {
    this.closed.emit(this.outcome);
  }

  private async run(outcome: EntryOutcome, action: () => Promise<SaveResult>): Promise<void> {
    this.saving.set(true);
    this.error.set('');
    const result = await action();
    this.saving.set(false);
    if (result !== 'ok') {
      this.error.set(ERRORS[result]);
      return;
    }
    this.outcome = outcome;
    this.dialog().nativeElement.close();
  }
}
