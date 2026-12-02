import {EntityPrefetchService} from '../../../shared/services/entity-prefetch.service';
import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {catchError, switchMap} from 'rxjs/operators';
import {PressDetailsDto} from '../models/press-details.dto';
import {LanguageService} from '../../settings/services/language.service';

@Injectable({providedIn: 'root'})
export class PressDetailsApiService {
  constructor(
    private readonly prefetch: EntityPrefetchService,
    private readonly languageService: LanguageService,
  ) {}

  /**
   * Stays subscribed to the language: the article title, introduction and text
   * are multi-language fields, so a language switch refetches the article.
   * Consumers must therefore unsubscribe — the read view does so through the
   * `async` pipe.
   */
  getDetails(articleId: number): Observable<PressDetailsDto | null> {
    return this.languageService.languageCode$.pipe(
      switchMap(() => this.prefetch.get<PressDetailsDto>('/press-details/', {id: articleId}).pipe(
        catchError(() => of(null)),
      )),
    );
  }
}
