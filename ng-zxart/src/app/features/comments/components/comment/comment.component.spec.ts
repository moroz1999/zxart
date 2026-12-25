import {CommonModule} from '@angular/common';
import {CUSTOM_ELEMENTS_SCHEMA} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideRouter, RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {of, throwError} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {CommentDto} from '../../models/comment.dto';
import {CommentsService} from '../../services/comments.service';
import {CommentComponent} from './comment.component';

const COMMENT: CommentDto = {
  id: 601327,
  author: null,
  date: '2026-11-07',
  content: 'Comment text',
  originalContent: 'Comment text',
  translated: '',
  canEdit: false,
  canDelete: false,
  canRetranslate: false,
  handled: null,
  target: {
    title: 'Target production',
    url: '/prod/151567',
    type: 'zxProd',
    imageUrl: '/images/prod.png',
  },
  children: [],
};

function renderComment(comment: CommentDto = COMMENT, commentsService: Partial<CommentsService> = {}): HTMLElement {
  TestBed.configureTestingModule({
    imports: [CommentComponent, TranslateModule.forRoot()],
    providers: [
      provideRouter([{path: '**', children: []}]),
      {provide: CommentsService, useValue: {deleteComment: vi.fn(), ...commentsService}},
    ],
  });
  TestBed.overrideComponent(CommentComponent, {
    set: {
      imports: [CommonModule, RouterLink, TranslateModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    },
  });
  const fixture = TestBed.createComponent(CommentComponent);
  fixture.componentRef.setInput('comment', comment);
  fixture.detectChanges();
  fixture.autoDetectChanges();

  return fixture.nativeElement as HTMLElement;
}

function retranslateButton(element: HTMLElement): HTMLElement | undefined {
  return Array.from(element.querySelectorAll<HTMLElement>('zx-button'))
    .find(button => button.textContent?.includes('comments.retranslate'));
}

function handledCheckbox(element: HTMLElement): HTMLElement | null {
  return element.querySelector<HTMLElement>('.comment-handled-toggle');
}

describe('CommentComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('links every target representation to the exact comment', () => {
    const element = renderComment();
    const links = Array.from(element.querySelectorAll<HTMLAnchorElement>(
      '.comment-target-image, .comment-target-title',
    ));

    expect(links).toHaveLength(2);
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/prod/151567/discussion#comment601327',
      '/prod/151567/discussion#comment601327',
    ]);
  });

  it('links an inline target to the exact comment', () => {
    const element = renderComment({
      ...COMMENT,
      target: {
        title: 'Target production',
        url: '/prod/151567',
        type: 'zxProd',
      },
    });

    expect(element.querySelector<HTMLAnchorElement>('.comment-target-inline a')?.getAttribute('href'))
      .toBe('/prod/151567/discussion#comment601327');
  });

  it('exposes an anchor for the rendered comment', () => {
    const element = renderComment();

    expect(element.querySelector('#comment601327')).not.toBeNull();
  });

  it('offers an editor to translate the comment again', () => {
    expect(retranslateButton(renderComment({...COMMENT, canRetranslate: true}))).toBeDefined();
  });

  it('offers nobody else to translate it again', () => {
    expect(retranslateButton(renderComment({...COMMENT, canRetranslate: false}))).toBeUndefined();
  });

  it('shows the new translation once it is made', async () => {
    const retranslateComment = vi.fn(() => of({...COMMENT, translated: 'Fresh translation', canRetranslate: true}));
    const element = renderComment({...COMMENT, translated: 'Old translation', canRetranslate: true}, {retranslateComment});

    retranslateButton(element)?.click();
    await Promise.resolve();

    expect(retranslateComment).toHaveBeenCalledWith(601327);
    expect(element.textContent).toContain('Fresh translation');
    expect(element.textContent).not.toContain('Old translation');
  });

  it('says so when the translation could not be made, and keeps the old one', async () => {
    const retranslateComment = vi.fn(() => throwError(() => new Error('Translation failed')));
    const element = renderComment({...COMMENT, translated: 'Old translation', canRetranslate: true}, {retranslateComment});

    retranslateButton(element)?.click();
    await Promise.resolve();

    expect(element.textContent).toContain('comments.retranslate-failed');
    expect(element.textContent).toContain('Old translation');
  });

  it('says nothing about being handled to whoever may not mark it', () => {
    const element = renderComment({...COMMENT, handled: null});

    expect(handledCheckbox(element)).toBeNull();
    expect(element.querySelector('.comment-handled')).toBeNull();
  });

  it('shows a handled comment with a badge', () => {
    const element = renderComment({...COMMENT, handled: true});

    expect(element.querySelector('.comment-handled')?.textContent).toContain('comments.handled');
  });

  it('shows no badge on a comment not handled yet', () => {
    const element = renderComment({...COMMENT, handled: false});

    expect(handledCheckbox(element)).not.toBeNull();
    expect(element.querySelector('.comment-handled')).toBeNull();
  });

  it('marks the comment handled from its checkbox', async () => {
    const setHandled = vi.fn(() => of({...COMMENT, handled: true}));
    const element = renderComment({...COMMENT, handled: false}, {setHandled});

    handledCheckbox(element)?.dispatchEvent(new CustomEvent('checkedChange'));
    await Promise.resolve();

    expect(setHandled).toHaveBeenCalledWith(601327, true);
    expect(element.querySelector('.comment-handled')).not.toBeNull();
  });

  it('says so when the comment could not be marked, and leaves it as it was', async () => {
    const setHandled = vi.fn(() => throwError(() => new Error('Refused')));
    const element = renderComment({...COMMENT, handled: false}, {setHandled});

    handledCheckbox(element)?.dispatchEvent(new CustomEvent('checkedChange'));
    await Promise.resolve();

    expect(element.textContent).toContain('comments.handled-failed');
    expect(element.querySelector('.comment-handled')).toBeNull();
  });
});
