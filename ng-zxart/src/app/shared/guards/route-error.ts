import {HttpErrorResponse} from '@angular/common/http';
import {RedirectCommand, Router, UrlTree} from '@angular/router';

export function routeError(router: Router, url: string, status: 404 | 500): RedirectCommand {
  const errorPage = router.parseUrl(status === 404 ? '/404' : '/load-error');
  return new RedirectCommand(errorPage, {browserUrl: router.parseUrl(url)});
}

export function routeRequestError(router: Router, url: string, error: unknown): RedirectCommand | UrlTree {
  const status = error instanceof HttpErrorResponse ? error.status : null;
  if (status === 401 || status === 403) {
    return router.parseUrl('/');
  }
  return routeError(router, url, status === 404 ? 404 : 500);
}
