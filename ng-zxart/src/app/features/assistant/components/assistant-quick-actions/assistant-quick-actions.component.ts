import {AsyncPipe} from '@angular/common';
import {ChangeDetectionStrategy, Component, EventEmitter, Output} from '@angular/core';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {ZxButtonComponent} from '../../../../shared/ui/zx-button/zx-button.component';
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {AssistantPageContextService} from '../../services/assistant-page-context.service';

/** The usual tasks: each gives the text that asks for it, for the user to send. */
@Component({
  selector: 'zx-assistant-quick-actions',
  standalone: true,
  imports: [AsyncPipe, TranslateModule, ZxButtonComponent, ZxInlineComponent],
  templateUrl: './assistant-quick-actions.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantQuickActionsComponent {
  @Output() picked = new EventEmitter<string>();

  /** Comments are read from the entity the page shows. */
  readonly onEntityPage$: Observable<boolean> = this.pageContext.page$.pipe(map(page => page.entityType !== undefined));

  constructor(
    private readonly pageContext: AssistantPageContextService,
    private readonly translate: TranslateService,
  ) {}

  pick(action: 'import' | 'comments'): void {
    this.picked.emit(this.translate.instant(`assistant.quick.${action}-text`));
  }
}
