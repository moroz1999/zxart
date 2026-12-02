import {EntityPrefetchService} from '../../../shared/services/entity-prefetch.service';
import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {catchError, switchMap} from 'rxjs/operators';
import {GroupCoreDto} from '../models/group-core.dto';
import {LanguageService} from '../../settings/services/language.service';

@Injectable({providedIn: 'root'})
export class GroupCoreApiService {
  constructor(
    private readonly prefetch: EntityPrefetchService,
    private readonly languageService: LanguageService,
  ) {}

  getCore(elementId: number): Observable<GroupCoreDto | null> {
    return this.languageService.languageCode$.pipe(
      switchMap(() => this.prefetch.get<GroupCoreDto>('/group-details/', {id: elementId}).pipe(
        catchError(() => of(null)),
      )),
    );
  }
}
