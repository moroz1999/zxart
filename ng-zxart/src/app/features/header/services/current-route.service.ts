import {inject, Injectable} from '@angular/core';
import {PRIMARY_OUTLET, Router, UrlTree} from '@angular/router';
import {MenuEntry} from '../../../shared/navigation/menu.config';

/**
 * Active-navigation state for the hand-built menus. The menu is a flat config
 * rather than a set of `routerLink` anchors, so `routerLinkActive` cannot be
 * used and the check is made against the router's own URL.
 */
@Injectable({
  providedIn: 'root',
})
export class CurrentRouteService {
  private readonly router = inject(Router);

  get pathname(): string {
    return this.toPath(this.router.parseUrl(this.router.url));
  }

  /** An entry is active on its own page, on the pages below it and on those of its submenu. */
  isActive(entry: MenuEntry): boolean {
    const path = this.pathname;
    return [entry, ...entry.children].some(({url}) => url !== '/' && (path === url || path.startsWith(`${url}/`)));
  }

  private toPath(tree: UrlTree): string {
    const group = tree.root.children[PRIMARY_OUTLET];
    return group ? '/' + group.segments.map(segment => segment.path).join('/') : '/';
  }
}
