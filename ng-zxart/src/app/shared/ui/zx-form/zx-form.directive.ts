import {afterNextRender, Directive, ElementRef, HostBinding, HostListener, inject, Injector, Input} from '@angular/core';

export type ZxFormFieldsLayout = 'horizontal' | 'vertical';

/**
 * Form layout host directive. Apply to a native <form> element:
 * <form zxForm fieldsLayout="horizontal" mobileFieldsLayout="vertical" [sectionWrap]="true">
 *
 * After a submit it brings the first field showing an error into view and focuses its input.
 * A field error is any alert (zx-control-errors, an error zx-form-message) inside a zx-form-field;
 * a whole-form message outside the fields does not move the page.
 */
@Directive({
  selector: '[zxForm]',
  standalone: true,
})
export class ZxFormDirective {
  @Input() fieldsLayout: ZxFormFieldsLayout = 'vertical';
  @Input() mobileFieldsLayout: ZxFormFieldsLayout = 'vertical';
  @Input() sectionWrap = false;
  /** Bordered appearance: fieldsets/sections separated by divider lines, action row as a footer strip. */
  @Input() divided = false;
  /** Number of columns the section field grids default to (1 or 2). */
  @Input() columns: 1 | 2 = 1;

  private readonly host = inject<ElementRef<HTMLFormElement>>(ElementRef);
  private readonly injector = inject(Injector);

  @HostListener('submit')
  onSubmit(): void {
    afterNextRender(() => this.revealFirstFieldError(), {injector: this.injector});
  }

  private revealFirstFieldError(): void {
    const alerts = this.host.nativeElement.querySelectorAll<HTMLElement>('zx-form-field [role="alert"]');
    const alert = Array.from(alerts).find(element => (element.textContent ?? '').trim() !== '');
    const field = alert?.closest<HTMLElement>('zx-form-field');
    if (!field) {
      return;
    }

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    field.scrollIntoView({block: 'center', behavior: reduceMotion ? 'auto' : 'smooth'});
    field.querySelector<HTMLElement>('input, textarea, select, [tabindex]:not([tabindex="-1"])')
      ?.focus({preventScroll: true});
  }

  @HostBinding('class') get hostClass(): string {
    const classes = ['zx-form'];
    if (this.fieldsLayout === 'horizontal') {
      classes.push('zx-form--fields-horizontal');
    }
    if (this.mobileFieldsLayout === 'vertical') {
      classes.push('zx-form--mobile-vertical');
    }
    if (this.sectionWrap) {
      classes.push('zx-form--section-wrap');
    }
    if (this.divided) {
      classes.push('zx-form--divided');
    }
    if (this.columns === 2) {
      classes.push('zx-form--cols-2');
    }
    return classes.join(' ');
  }
}
