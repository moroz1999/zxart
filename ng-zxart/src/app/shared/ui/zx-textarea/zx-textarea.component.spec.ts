import {ChangeDetectionStrategy, Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {afterEach, describe, expect, it} from 'vitest';
import {ZxTextareaComponent} from './zx-textarea.component';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, ZxTextareaComponent],
  template: '<zx-textarea [formControl]="text"></zx-textarea>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {
  readonly text = new FormControl('', {nonNullable: true});
}

describe('ZxTextareaComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows a text set by the form at once, and empties when the form does', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const field = (fixture.nativeElement as HTMLElement).querySelector('textarea');

    fixture.componentInstance.text.setValue('Import the programs');
    fixture.detectChanges();
    expect(field?.value).toBe('Import the programs');

    fixture.componentInstance.text.setValue('');
    fixture.detectChanges();
    expect(field?.value).toBe('');
  });
});
