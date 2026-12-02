import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {catchError, shareReplay} from 'rxjs/operators';
import {EntityPrefetchService} from '../../../shared/services/entity-prefetch.service';
import {TagPageDto, TagPageSection} from '../models/tag-page.dto';

@Injectable({providedIn: 'root'})
export class TagPageApiService {
  constructor(private readonly prefetch: EntityPrefetchService) {}

  get(tagId: number, section: TagPageSection): Observable<TagPageDto | null> {
    return this.prefetch.get<TagPageDto>('/tag-details/', {id: tagId, section}).pipe(
      catchError(() => of(null)),
      shareReplay({bufferSize: 1, refCount: false}),
    );
  }
}
