import {Component} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {NgIf} from '@angular/common';
import {TranslateModule} from '@ngx-translate/core';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ZxFormDirective} from './zx-form.directive';
import {ZxFormFieldComponent} from './zx-form-field/zx-form-field.component';
import {ZxFormControlComponent} from './zx-form-control/zx-form-control.component';
import {ZxControlErrorsComponent} from './zx-control-errors/zx-control-errors.component';
import {ZxFormMessageComponent} from './zx-form-message/zx-form-message.component';

@Component({
  standalone: true,
  imports: [
    ReactiveFormsModule,
    NgIf,
    TranslateModule,
    ZxFormDirective,
    ZxFormFieldComponent,
    ZxFormControlComponent,
    ZxControlErrorsComponent,
    ZxFormMessageComponent,
  ],
  template: `
    <form zxForm [formGroup]="form" (ngSubmit)="onSubmit()">
      <zx-form-field id="title-field">
        <zx-form-control>
          <input id="title-input" formControlName="title">
          <zx-control-errors [control]="form.controls.title" [messages]="{required: 'title-required'}"></zx-control-errors>
        </zx-form-control>
      </zx-form-field>
      <zx-form-field id="author-field">
        <zx-form-control>
          <input id="author-input" formControlName="author">
          <zx-control-errors [control]="form.controls.author" [messages]="{required: 'author-required'}"></zx-control-errors>
        </zx-form-control>
      </zx-form-field>
      <zx-form-field id="file-field">
        <zx-form-control>
          <input id="file-input" type="file">
          <zx-form-message *ngIf="fileError" variant="error">file-error</zx-form-message>
        </zx-form-control>
      </zx-form-field>
      <zx-form-message *ngIf="generalError" variant="error">general-error</zx-form-message>
      <button id="submit" type="submit">Save</button>
    </form>
  `,
})
class FormHostComponent {
  readonly form = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    author: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });
  fileError = false;
  generalError = false;

  onSubmit(): void {
    this.form.markAllAsTouched();
  }
}

describe('zxForm scroll to the first field error on submit', () => {
  let fixture: ComponentFixture<FormHostComponent>;
  let host: FormHostComponent;
  let scrolled: Element[];

  beforeEach(() => {
    scrolled = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this);
    });
    TestBed.configureTestingModule({imports: [FormHostComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(FormHostComponent);
    host = fixture.componentInstance;
    fixture.autoDetectChanges();
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.nativeElement.remove();
    TestBed.resetTestingModule();
  });

  async function submit(): Promise<void> {
    (fixture.nativeElement.querySelector('#submit') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  function element(selector: string): Element {
    return fixture.nativeElement.querySelector(selector) as Element;
  }

  it('brings the first field with an error into view and focuses its input', async () => {
    await submit();

    expect(scrolled).toEqual([element('#title-field')]);
    expect(document.activeElement).toBe(element('#title-input'));
  });

  it('skips fields that are valid and goes to the first one still in error', async () => {
    host.form.controls.title.setValue('Elite');

    await submit();

    expect(scrolled).toEqual([element('#author-field')]);
    expect(document.activeElement).toBe(element('#author-input'));
  });

  it('treats an error message placed inside a field as a field error', async () => {
    host.form.setValue({title: 'Elite', author: 'Ultimate'});
    host.fileError = true;

    await submit();

    expect(scrolled).toEqual([element('#file-field')]);
  });

  it('does not move the page when the form has no field errors', async () => {
    host.form.setValue({title: 'Elite', author: 'Ultimate'});

    await submit();

    expect(scrolled).toEqual([]);
  });

  it('does not move the page for a whole-form error that belongs to no field', async () => {
    host.form.setValue({title: 'Elite', author: 'Ultimate'});
    host.generalError = true;

    await submit();

    expect(scrolled).toEqual([]);
  });
});
