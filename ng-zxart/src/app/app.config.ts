import {ApplicationConfig, importProvidersFrom} from '@angular/core';
import {APP_BASE_HREF} from '@angular/common';
import {
  provideRouter,
  RouteReuseStrategy,
  withComponentInputBinding,
  withDisabledInitialNavigation,
} from '@angular/router';
import {provideHttpClient, withInterceptors, HttpClient} from '@angular/common/http';
import {provideAnimationsAsync} from '@angular/platform-browser/animations/async';
import {provideTranslateService, TranslateLoader} from '@ngx-translate/core';
import {TranslateHttpLoader} from '@ngx-translate/http-loader';
import {AngularSvgIconModule} from 'angular-svg-icon';
import {APP_ROUTES} from './app.routes';
import {languageInterceptor} from './features/settings/interceptors/language.interceptor';
import {GALLERY_OPENER} from './shared/models/gallery-opener';
import {PictureGalleryService} from './features/picture-gallery/services/picture-gallery.service';
import {RecordRouteReuseStrategy} from './shared/utils/record-route-reuse.strategy';
import {environment} from '../environments/environment';

export function HttpLoaderFactory(http: HttpClient): TranslateHttpLoader {
  return new TranslateHttpLoader(http, `${environment.assetsUrl}i18n/`, '.json');
}

/**
 * Root application configuration for the standalone SPA. Initial navigation is
 * disabled here and started manually in SpaRootComponent, so the interface
 * language is set up before the first navigation resolves.
 *
 * The router's base href comes from `APP_BASE_HREF` rather than a `<base>` tag:
 * a `<base>` element would also become the resolution root for bare `#anchor`
 * links, sending in-page anchors to the home page.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    {provide: APP_BASE_HREF, useValue: '/'},
    {provide: GALLERY_OPENER, useExisting: PictureGalleryService},
    provideRouter(APP_ROUTES, withDisabledInitialNavigation(), withComponentInputBinding()),
    {provide: RouteReuseStrategy, useClass: RecordRouteReuseStrategy},
    provideHttpClient(withInterceptors([languageInterceptor])),
    // The animation engine is a tenth of the initial bundle and every animation
    // in the app belongs to something the visitor opens, so it loads in its own
    // chunk. Components render immediately meanwhile: the renderer queues their
    // animation bindings and replays them once the engine arrives.
    provideAnimationsAsync(),
    provideTranslateService({
      loader: {
        provide: TranslateLoader,
        useFactory: HttpLoaderFactory,
        deps: [HttpClient],
      },
    }),
    importProvidersFrom(AngularSvgIconModule.forRoot()),
  ],
};
