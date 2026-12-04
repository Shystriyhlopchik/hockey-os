import { Directive, ElementRef, forwardRef, inject, signal } from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { completeMatchTime, formatMatchTimeInput, validMatchTime } from './match-time';

@Directive({
  selector: 'input[appMatchTime]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MatchTimeInput), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => MatchTimeInput), multi: true },
  ],
  host: {
    inputmode: 'numeric',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'ММ:СС',
    '[attr.aria-invalid]': 'invalid() ? "true" : null',
    '(input)': 'handleInput()',
    '(blur)': 'handleBlur()',
    '(focus)': 'selectTime()',
  },
})
export class MatchTimeInput implements ControlValueAccessor, Validator {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);
  protected readonly invalid = signal(false);
  private change: (value: string) => void = () => {};
  private touch: () => void = () => {};
  writeValue(value: string | null): void {
    this.element.nativeElement.value = value || '';
    this.invalid.set(!validMatchTime(value || ''));
  }
  registerOnChange(fn: (value: string) => void): void {
    this.change = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.touch = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.element.nativeElement.disabled = disabled;
  }
  validate(): ValidationErrors | null {
    return validMatchTime(this.element.nativeElement.value) ? null : { matchTime: true };
  }
  protected selectTime(): void {
    this.element.nativeElement.select();
  }
  protected handleInput(): void {
    this.update(formatMatchTimeInput(this.element.nativeElement.value));
  }
  protected handleBlur(): void {
    this.update(completeMatchTime(this.element.nativeElement.value));
    this.touch();
  }
  private update(value: string): void {
    this.element.nativeElement.value = value;
    this.invalid.set(!validMatchTime(value));
    this.change(value);
  }
}
