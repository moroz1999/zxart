import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {catchError, map, of} from 'rxjs';
import {ElementPrivilegesApiService} from '../services/element-privileges-api.service';
import {routeError, routeRequestError} from './route-error';

/**
 * Route guard for entity form routes. Allows activation only if the current user
 * has the required privilege on the entity (route `data.privilege`) and the entity
 * is one of the structure types the route accepts (`data.entityTypes`); otherwise
 * redirects to the entity page (`/{data.entityPath}/{id}`), or shows 404 for an
 * element of another type. The backend enforces the same privilege — this is the
 * front-end gate so the form is never shown to users who cannot use it.
 */
export const editPrivilegeGuard: CanActivateFn = (route, state) => {
  const api = inject(ElementPrivilegesApiService);
  const router = inject(Router);

  const id = Number(route.paramMap.get('id')) || 0;
  const privilege = route.data['privilege'] as string;
  const entityPath = route.data['entityPath'] as string;
  const entityTypes = route.data['entityTypes'] as readonly string[] | undefined;

  if (!privilege || !entityPath || !entityTypes?.length) {
    return router.createUrlTree(['/']);
  }
  if (!Number.isSafeInteger(id) || id <= 0) {
    return routeError(router, state.url, 404);
  }

  return api.requestPrivileges(id, [privilege], entityTypes).pipe(
    map(privileges =>
      privileges[privilege] === true ? true : router.createUrlTree([`/${entityPath}/${id}`]),
    ),
    catchError((error: unknown) => of(routeRequestError(router, state.url, error))),
  );
};
