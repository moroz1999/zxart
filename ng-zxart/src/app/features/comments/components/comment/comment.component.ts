import {CommonModule} from '@angular/common';
import {ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output} from '@angular/core';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {CommentDto} from '../../models/comment.dto';
import {CommentChangeEvent} from '../../models/comment-change-event';
import {CommentsService} from '../../services/comments.service';
import {ZxButtonComponent} from '../../../../shared/ui/zx-button/zx-button.component';
import {ZxPanelComponent} from '../../../../shared/ui/zx-panel/zx-panel.component';
import {ZxFormMessageComponent} from '../../../../shared/ui/zx-form/zx-form-message/zx-form-message.component';
import {ZxCheckboxComponent} from '../../../../shared/ui/zx-checkbox/zx-checkbox.component';
import {ZxChipComponent} from '../../../../shared/ui/zx-chip/zx-chip.component';
import {CommentFormComponent} from '../comment-form/comment-form.component';
import {ZxUserComponent} from '../../../../entities/zx-user/zx-user.component';
import {ZxStackComponent} from "../../../../shared/ui/zx-stack/zx-stack.component";
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {ZxInsetComponent} from '../../../../shared/ui/zx-inset/zx-inset.component';
import {TextDirective} from '../../../../shared/ui/typography/directives/text.directive';
import {RouterLink} from '@angular/router';
import {CommentLink, commentLink} from '../../utils/comment-link';

@Component({
  selector: 'zx-comment',
  standalone: true,
  imports: [RouterLink, 
    CommonModule,
    TranslateModule,
    CommentFormComponent,
    ZxUserComponent,
    ZxButtonComponent,
    ZxPanelComponent,
    ZxStackComponent,
    ZxInlineComponent,
    ZxInsetComponent,
    ZxFormMessageComponent,
    ZxCheckboxComponent,
    ZxChipComponent,
    TextDirective
  ],
  templateUrl: './comment.component.html',
  styleUrls: ['./comment.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentComponent {
  @Input() comment!: CommentDto;
  @Input() showTarget = true;
  @Output() commentChanged = new EventEmitter<CommentChangeEvent>();

  showReplyForm = false;
  showEditForm = false;
  showOriginal = false;
  retranslating = false;
  retranslateFailed = false;
  markingHandled = false;
  handledFailed = false;
  /** What the checkbox shows while the mark is being set; null once the comment tells it. */
  handledShown: boolean | null = null;

  constructor(
    private commentsService: CommentsService,
    private translate: TranslateService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
  ) {}

  get hasImage(): boolean {
    return !!this.comment.target?.imageUrl;
  }

  get targetLink(): CommentLink | null {
    return this.comment.target ? commentLink(this.comment.id, this.comment.target) : null;
  }

  get safeContent(): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(this.displayedContent);
  }

  get hasTranslation(): boolean {
    return this.comment.translated.trim() !== '';
  }

  get displayedContent(): string {
    if (this.showOriginal === false && this.hasTranslation) {
      return this.comment.translated;
    }

    return this.comment.content;
  }

  onReply(): void {
    this.showReplyForm = !this.showReplyForm;
    this.showEditForm = false;
  }

  onEdit(): void {
    this.showEditForm = !this.showEditForm;
    this.showReplyForm = false;
  }

  onDelete(): void {
    this.translate.get('comments.confirm-delete').subscribe((msg: string) => {
      if (confirm(msg)) {
        this.commentsService.deleteComment(this.comment.id).subscribe(() => {
          this.commentChanged.emit({type: 'delete', comment: this.comment});
        });
      }
    });
  }

  onCommentSaved(comment: CommentDto): void {
    this.showReplyForm = false;
    this.showEditForm = false;

    if (comment.id === this.comment.id) {
      this.comment.content = comment.content;
      this.comment.originalContent = comment.originalContent;
      this.comment.translated = comment.translated;
      this.comment.date = comment.date;
      this.comment.canEdit = comment.canEdit;
      this.comment.canDelete = comment.canDelete;
      this.comment.handled = comment.handled;
      this.commentChanged.emit({type: 'edit', comment});
      return;
    }

    if (comment.parentId === this.comment.id) {
      const children = Array.isArray(this.comment.children) ? this.comment.children : [];
      this.comment.children = [...children, comment];
      this.commentChanged.emit({type: 'reply', comment});
      return;
    }

    this.commentChanged.emit({type: 'edit', comment});
  }

  onRetranslate(): void {
    this.retranslating = true;
    this.retranslateFailed = false;
    this.commentsService.retranslateComment(this.comment.id).subscribe({
      next: comment => {
        this.comment.translated = comment.translated;
        this.showOriginal = false;
        this.retranslating = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.retranslateFailed = true;
        this.retranslating = false;
        this.cdr.markForCheck();
      },
    });
  }

  onHandledChange(): void {
    const handled = this.comment.handled !== true;
    this.markingHandled = true;
    this.handledFailed = false;
    this.handledShown = handled;
    this.commentsService.setHandled(this.comment.id, handled).subscribe({
      next: comment => {
        this.comment.handled = comment.handled;
        this.finishMarkingHandled(false);
      },
      error: () => this.finishMarkingHandled(true),
    });
  }

  toggleTranslation(): void {
    this.showOriginal = !this.showOriginal;
  }

  onChildChanged(event: CommentChangeEvent): void {
    if (event.type === 'delete') {
      const children = Array.isArray(this.comment.children) ? this.comment.children : [];
      this.comment.children = children.filter(child => child.id !== event.comment.id);
    }
    this.commentChanged.emit(event);
  }

  private finishMarkingHandled(failed: boolean): void {
    this.handledFailed = failed;
    this.markingHandled = false;
    this.handledShown = null;
    this.cdr.markForCheck();
  }
}
