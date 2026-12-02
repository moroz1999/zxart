import {DOCUMENT} from '@angular/common';
import {Injectable, inject} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Router} from '@angular/router';
import {defer, Observable, of, shareReplay, tap} from 'rxjs';

/**
 * Starts an entity request before the page that needs it exists.
 *
 * A routed page ships in its own chunk, so its API service cannot ask for
 * anything until that chunk — and everything it imports — has been downloaded
 * and parsed. On a phone connection that is over a second during which the
 * connection sits idle. A route resolver primes the response here instead, from
 * the initial bundle, and the page's own API service picks the in-flight
 * request up when it finally runs.
 *
 * A guard can also load the main entity before activation. Each entry belongs
 * to one navigation and is handed over on first read.
 */
@Injectable({providedIn: 'root'})
export class EntityPrefetchService {
  private readonly entries = new Map<string, Observable<unknown>>();
  private readonly document = inject(DOCUMENT);
  private navigationId: number | undefined;

  constructor(private readonly http: HttpClient, private readonly router: Router) {}

  prepare<T>(url: string, params: Record<string, string | number>): Observable<T> {
    this.syncNavigation();
    const key = this.buildKey(url, params);
    return this.request<T>(url, params).pipe(
      tap(response => this.entries.set(key, of(response))),
    );
  }

  /**
   * Issues the requests and keeps their responses. Subscribing here is what
   * puts them on the wire; `shareReplay` then holds the value for the reader.
   */
  prefetch(urls: readonly string[], params: Record<string, string | number>): void {
    this.syncNavigation();
    for (const url of urls) {
      const response$ = this.request(url, params).pipe(shareReplay({bufferSize: 1, refCount: false}));
      this.entries.set(this.buildKey(url, params), response$);
      response$.subscribe({error: () => undefined});
    }
  }

  /** The prefetched response for this exact request, or a fresh one. */
  get<T>(url: string, params: Record<string, string | number>): Observable<T> {
    return defer(() => this.take<T>(url, params) ?? this.request<T>(url, params)).pipe(
      shareReplay({bufferSize: 1, refCount: false}),
    );
  }

  private take<T>(url: string, params: Record<string, string | number>): Observable<T> | undefined {
    this.syncNavigation();
    const key = this.buildKey(url, params);
    const prefetched = this.entries.get(key);
    this.entries.delete(key);
    return prefetched as Observable<T> | undefined;
  }

  private syncNavigation(): void {
    const navigationId = this.router.getCurrentNavigation()?.id ?? this.router.lastSuccessfulNavigation?.id;
    if (this.navigationId !== navigationId) {
      this.entries.clear();
      this.navigationId = navigationId;
    }
  }

  private request<T>(url: string, params: Record<string, string | number>): Observable<T> {
    let httpParams = new HttpParams();
    for (const [name, value] of Object.entries(params)) {
      httpParams = httpParams.set(name, String(value));
    }
    return this.http.get<T>(url, {params: httpParams});
  }

  private buildKey(url: string, params: Record<string, string | number>): string {
    const parts = Object.entries(params)
      .map(([name, value]) => `${name}=${value}`)
      .sort();
    return `${this.document.documentElement.lang}:${url}?${parts.join('&')}`;
  }
}
