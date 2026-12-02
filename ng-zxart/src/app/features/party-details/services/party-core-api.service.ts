import {EntityPrefetchService} from '../../../shared/services/entity-prefetch.service';
import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {catchError, switchMap} from 'rxjs/operators';
import {PartyCoreDto} from '../models/party-core.dto';
import {LanguageService} from '../../settings/services/language.service';

@Injectable({providedIn: 'root'})
export class PartyCoreApiService {
  constructor(
    private readonly prefetch: EntityPrefetchService,
    private readonly languageService: LanguageService,
  ) {}

  getCore(elementId: number): Observable<PartyCoreDto | null> {
    return this.languageService.languageCode$.pipe(
      switchMap(() => this.prefetch.get<PartyCoreDto>('/party-details/', {id: elementId}).pipe(
        catchError(() => of(null)),
      )),
    );
  }
}
