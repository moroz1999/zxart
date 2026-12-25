import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';
import {of} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AssistantPage} from '../../../../shared/models/assistant-data';
import {AssistantPageContextService} from '../../services/assistant-page-context.service';
import {AssistantQuickActionsComponent} from './assistant-quick-actions.component';

function render(page: AssistantPage) {
  TestBed.configureTestingModule({
    imports: [AssistantQuickActionsComponent, TranslateModule.forRoot()],
    providers: [{provide: AssistantPageContextService, useValue: {page$: of(page)}}],
  });
  const fixture = TestBed.createComponent(AssistantQuickActionsComponent);
  const picked = vi.fn();
  fixture.componentInstance.picked.subscribe(picked);
  fixture.detectChanges();
  return {buttons: [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')], picked};
}

describe('AssistantQuickActionsComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('offers to import on any page and gives the text to send', () => {
    const {buttons, picked} = render({url: 'https://zxart.ee/'});

    expect(buttons.map(button => button.textContent?.trim())).toEqual(['assistant.quick.import']);
    buttons[0].click();
    expect(picked).toHaveBeenCalledWith('assistant.quick.import-text');
  });

  it('offers corrections from comments on the page of an entity', () => {
    const {buttons, picked} = render({url: 'https://zxart.ee/prod/5', entityType: 'prod', entityId: 5});

    expect(buttons.map(button => button.textContent?.trim())).toEqual(['assistant.quick.import', 'assistant.quick.comments']);
    buttons[1].click();
    expect(picked).toHaveBeenCalledWith('assistant.quick.comments-text');
  });
});
