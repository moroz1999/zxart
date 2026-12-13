import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {EmulatorScreenshot} from '../engines/emulator-engine';

@Injectable({providedIn: 'root'})
export class EmulatorScreenshotService {
  constructor(private http: HttpClient) {}

  upload(screenshot: EmulatorScreenshot, elementId: number): Observable<unknown> {
    return this.http.post('/screenshot-upload/', screenshot.data, {
      params: {id: elementId, format: screenshot.format},
    });
  }
}
