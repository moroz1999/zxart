import {Injectable} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable, of, throwError} from 'rxjs';
import {catchError, map, switchMap, take} from 'rxjs/operators';
import {CommentDto, CommentsListDto} from '../models/comment.dto';
import {LanguageService} from '../../settings/services/language.service';

@Injectable({
  providedIn: 'root'
})
export class CommentsService {
  constructor(
    private http: HttpClient,
    private languageService: LanguageService,
  ) {}

  /**
   * Stays subscribed to the language so the latest-comments widget reloads
   * server-localized content after a language switch.
   */
  getLatestComments(limit: number = 10): Observable<CommentDto[]> {
    return this.languageService.languageCode$.pipe(
      switchMap(languageCode => this.http.get<CommentDto[]>(`/comments-data/?action=latest&limit=${limit}&lang=${languageCode}`)),
      catchError(err => throwError(() => err))
    );
  }

  /**
   * Stays subscribed to the language so a language switch refetches the thread
   * in the newly selected language. Consumers must therefore unsubscribe — the
   * entity comments block does so through the `async` pipe.
   */
  getComments(elementId: number): Observable<CommentDto[]> {
    return this.languageService.languageCode$.pipe(
      switchMap(languageCode => this.http.get<CommentDto[]>(`/comments-data/id:${elementId}/?lang=${languageCode}`)),
      map(comments => this.normalizeComments(comments)),
      catchError(err => throwError(() => err))
    );
  }

  getAllComments(page: number = 1): Observable<CommentsListDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.get<CommentsListDto>(`/comments-data/?action=list&page=${page}&lang=${languageCode}`)),
      catchError(err => throwError(() => err))
    );
  }

  getAuthorComments(authorId: number, page = 1, perPage = 50): Observable<CommentsListDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.get<CommentsListDto>(
        `/comments-data/?action=byAuthor&id=${authorId}&page=${page}&perPage=${perPage}&lang=${languageCode}`
      )),
      catchError(() => of({comments: [], currentPage: 1, pagesAmount: 0, totalCount: 0})),
    );
  }

  getGroupComments(groupId: number, page = 1, perPage = 50): Observable<CommentsListDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.get<CommentsListDto>(
        `/group-comments/?id=${groupId}&page=${page}&perPage=${perPage}&lang=${languageCode}`
      )),
      catchError(() => of({comments: [], currentPage: 1, pagesAmount: 0, totalCount: 0})),
    );
  }

  getPartyComments(partyId: number, page = 1, perPage = 50): Observable<CommentsListDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.get<CommentsListDto>(
        `/party-comments/?id=${partyId}&page=${page}&perPage=${perPage}&lang=${languageCode}`
      )),
      catchError(() => of({comments: [], currentPage: 1, pagesAmount: 0, totalCount: 0})),
    );
  }

  addComment(targetId: number, content: string): Observable<CommentDto> {
    const body = new HttpParams()
      .set('id', targetId.toString())
      .set('content', content)
      .set('action', 'add');

    return this.http.post<CommentDto>('/comments-data/', body, {
      headers: {'Content-Type': 'application/x-www-form-urlencoded'}
    }).pipe(
      catchError(err => throwError(() => new Error(err.error?.errorMessage || 'Failed to add comment')))
    );
  }

  updateComment(commentId: number, content: string): Observable<CommentDto> {
    const body = new HttpParams()
      .set('id', commentId.toString())
      .set('content', content)
      .set('action', 'update');

    return this.http.post<CommentDto>('/comments-data/', body, {
      headers: {'Content-Type': 'application/x-www-form-urlencoded'}
    }).pipe(
      catchError(err => throwError(() => new Error(err.error?.errorMessage || 'Failed to update comment')))
    );
  }

  /**
   * Translates the comment again at once and answers it in the current
   * interface language.
   */
  retranslateComment(commentId: number): Observable<CommentDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.post<CommentDto>('/comments-data/', new HttpParams()
        .set('id', commentId.toString())
        .set('action', 'retranslate')
        .set('lang', languageCode), {
        headers: {'Content-Type': 'application/x-www-form-urlencoded'}
      })),
      catchError(err => throwError(() => new Error(err.error?.errorMessage || 'Failed to retranslate comment')))
    );
  }

  /** Marks that the corrections the comment asks for are made, or takes the mark back. */
  setHandled(commentId: number, handled: boolean): Observable<CommentDto> {
    return this.languageService.languageCode$.pipe(
      take(1),
      switchMap(languageCode => this.http.post<CommentDto>('/comments-data/', new HttpParams()
        .set('id', commentId.toString())
        .set('action', 'setHandled')
        .set('handled', handled ? '1' : '0')
        .set('lang', languageCode), {
        headers: {'Content-Type': 'application/x-www-form-urlencoded'}
      })),
      catchError(err => throwError(() => new Error(err.error?.errorMessage || 'Failed to mark comment as handled')))
    );
  }

  deleteComment(commentId: number): Observable<void> {
    const body = new HttpParams()
      .set('id', commentId.toString())
      .set('action', 'delete');

    return this.http.post<null>('/comments-data/', body, {
      headers: {'Content-Type': 'application/x-www-form-urlencoded'}
    }).pipe(
      map(() => void 0),
      catchError(err => throwError(() => new Error(err.error?.errorMessage || 'Failed to delete comment')))
    );
  }

  private normalizeComments(comments: CommentDto[]): CommentDto[] {
    if (!comments.length) {
      return [];
    }

    const hasChildren = comments.some(comment => Array.isArray(comment.children) && comment.children.length > 0);
    const hasParent = comments.some(comment => comment.parentId);

    if (hasChildren || !hasParent) {
      return comments.map(comment => ({
        ...comment,
        children: Array.isArray(comment.children) ? comment.children : [],
      }));
    }

    const items = comments.map(comment => ({
      ...comment,
      children: Array.isArray(comment.children) ? comment.children : [],
    }));

    const index = new Map<number, CommentDto>();
    for (const item of items) {
      index.set(item.id, item);
    }

    const roots: CommentDto[] = [];
    for (const item of items) {
      const parentId = item.parentId;
      if (parentId && index.has(parentId)) {
        index.get(parentId)!.children.push(item);
      } else {
        roots.push(item);
      }
    }

    return roots;
  }
}
