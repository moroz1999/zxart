import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {BehaviorSubject, EMPTY, of} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ConfirmDialogService} from '../../../../shared/ui/zx-confirm-dialog/confirm-dialog.service';
import {AssistantView} from '../../models/assistant-view';
import {AssistantPageContextService} from '../../services/assistant-page-context.service';
import {AssistantPanelService} from '../../services/assistant-panel.service';
import {AssistantStore} from '../../services/assistant-store.service';
import {AssistantDrawerComponent} from './assistant-drawer.component';

const NEW_CONVERSATION: AssistantView = {
  conversationId: null, hasConversation: false, items: [], running: false, stopping: false, error: null,
};

function render(view: Partial<AssistantView> = {}) {
  const store = {
    view$: new BehaviorSubject<AssistantView>({...NEW_CONVERSATION, ...view}),
    conversations$: of([{id: 9, title: 'Old talk', lastMessageAt: 0, running: false}]),
    draft$: of(''),
    polling$: EMPTY,
    loadConversations: vi.fn(() => of(undefined)),
    setDraft: vi.fn(),
    startNew: vi.fn(),
    startWith: vi.fn(),
    select: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [AssistantDrawerComponent, TranslateModule.forRoot()],
    providers: [
      {provide: AssistantStore, useValue: store},
      {provide: AssistantPanelService, useValue: {close: vi.fn()}},
      {provide: ConfirmDialogService, useValue: {confirm: vi.fn()}},
      {provide: AssistantPageContextService, useValue: {title$: of('Page'), page$: of({url: 'https://zxart.ee/'})}},
      {provide: SvgIconRegistryService, useValue: {loadSvg: () => of(undefined), getSvgByName: () => of(undefined)}},
    ],
  });
  const fixture = TestBed.createComponent(AssistantDrawerComponent);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('.ast-header button')]
    .find(item => item.textContent?.trim() === text);
  const click = (text: string) => {
    button(text)?.click();
    fixture.detectChanges();
  };
  return {host, store, button, click};
}

describe('AssistantDrawerComponent header', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('always offers both the conversations and a new one, even on a new conversation', () => {
    const {button} = render();

    expect(button('assistant.conversations')).toBeDefined();
    expect(button('assistant.new')).toBeDefined();
  });

  it('opens the list of conversations in place of the open one, and closes it by the same button', () => {
    const {host, click} = render({conversationId: 5, hasConversation: true});

    click('assistant.conversations');
    expect(host.querySelector('zx-assistant-conversations')).not.toBeNull();
    expect(host.querySelector('zx-textarea')).toBeNull();

    click('assistant.conversations');
    expect(host.querySelector('zx-assistant-conversations')).toBeNull();
    expect(host.querySelector('zx-textarea')).not.toBeNull();
  });

  it('goes from the list straight to a new conversation', () => {
    const {host, store, click} = render({conversationId: 5, hasConversation: true});

    click('assistant.conversations');
    click('assistant.new');

    expect(store.startNew).toHaveBeenCalledTimes(1);
    expect(host.querySelector('zx-assistant-conversations')).toBeNull();
    expect(host.querySelector('zx-textarea')).not.toBeNull();
  });
});
