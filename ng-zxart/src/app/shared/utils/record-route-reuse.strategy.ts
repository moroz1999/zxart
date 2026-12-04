import {Injectable} from '@angular/core';
import {ActivatedRouteSnapshot, BaseRouteReuseStrategy} from '@angular/router';

/**
 * Keeps a routed component alive only while its own path parameters stay the
 * same, so every record opens in a fresh page instance and no state of the
 * previous record can survive the navigation.
 *
 * Optional trailing segments (tabs, letters, years) are child routes with
 * parameters of their own, so changing them leaves the page itself in place.
 */
@Injectable()
export class RecordRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    return super.shouldReuseRoute(future, curr) && this.hasSameParams(future, curr);
  }

  private hasSameParams(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    const names = future.paramMap.keys;
    return names.length === curr.paramMap.keys.length
      && names.every(name => future.paramMap.get(name) === curr.paramMap.get(name));
  }
}
