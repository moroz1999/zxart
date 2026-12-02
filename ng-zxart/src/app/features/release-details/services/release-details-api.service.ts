import {HttpParams} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {catchError} from 'rxjs/operators';
import {EntityPrefetchService} from '../../../shared/services/entity-prefetch.service';
import {ReleaseDetailsDto} from '../models/release-details.dto';

@Injectable({providedIn: 'root'})
export class ReleaseDetailsApiService {
  constructor(private readonly prefetch: EntityPrefetchService) {}

  getDetails(releaseId: number): Observable<ReleaseDetailsDto | null> {
    return this.prefetch.get<ReleaseDetailsDto>('/release-details/', {id: releaseId}).pipe(
      catchError(() => of(null)),
    );
  }

  getFileContentUrl(releaseId: number, fileId: number): string {
    const params = new HttpParams()
      .set('id', String(releaseId))
      .set('fileId', String(fileId));
    return `/release-file-content/?${params.toString()}`;
  }
}
