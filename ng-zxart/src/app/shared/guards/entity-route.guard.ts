import {inject, Injector, runInInjectionContext} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {catchError, map, Observable, of, switchMap} from 'rxjs';
import {EntityPrefetchService} from '../services/entity-prefetch.service';
import {RootPrivilegeService} from '../services/root-privilege.service';
import {routeError, routeRequestError} from './route-error';

export function entityRouteGuard(load: (id: number) => Observable<boolean>, requireRootPrivilege = false): CanActivateFn {
  return (route, state) => {
    const router = inject(Router);
    const injector = inject(Injector);
    const id = Number(route.paramMap.get('id'));
    const privilege = route.data['privilege'] as string | undefined;
    const access$ = requireRootPrivilege
      ? (privilege ? inject(RootPrivilegeService).has(privilege) : of(false))
      : of(true);

    return access$.pipe(
      switchMap(allowed => {
        if (!allowed) {
          return of(router.parseUrl('/'));
        }
        if (!Number.isSafeInteger(id) || id <= 0) {
          return of(routeError(router, state.url, 404));
        }
        return runInInjectionContext(injector, () => load(id)).pipe(
          map(found => found ? true : routeError(router, state.url, 404)),
        );
      }),
      catchError((error: unknown) => of(routeRequestError(router, state.url, error))),
    );
  };
}

export function entityDetailsGuard(
  endpoint: string,
  params: Record<string, string> = {},
  requireRootPrivilege = false,
): CanActivateFn {
  return entityRouteGuard(
    id => inject(EntityPrefetchService).prepare(endpoint, {...params, id}).pipe(map(() => true)),
    requireRootPrivilege,
  );
}
