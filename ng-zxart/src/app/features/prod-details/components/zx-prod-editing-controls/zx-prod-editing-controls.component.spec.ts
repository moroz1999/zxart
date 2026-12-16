import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Routes} from '@angular/router';
import {describe, expect, it} from 'vitest';
import {APP_ROUTES} from '../../../../app.routes';
import {ZxProdEditingControlsComponent} from './zx-prod-editing-controls.component';

function translation(language: string, key: string): unknown {
  const bundle = JSON.parse(readFileSync(resolve(`src/assets/i18n/${language}.json`), 'utf8'));
  return key.split('.').reduce((node, part) => node?.[part], bundle);
}

function allRoutes(routes: Routes): Routes {
  return routes.flatMap(route => [route, ...allRoutes(route.children ?? [])]);
}

describe('ZxProdEditingControlsComponent', () => {
  it.each([
    ['music', 'musicUploadForm.batchUploadForm', 'music/add'],
    ['graphics', 'picturesUploadForm.batchUploadForm', 'pictures/add'],
  ])('offers to upload %s to those who may, on the batch upload page of the production', (_kind, privilege, segment) => {
    const controls = new ZxProdEditingControlsComponent();

    const action = controls.addActions.find(candidate => candidate.privilege === privilege);
    expect(action).toBeDefined();
    expect(controls.buildAddActionUrl(action!.action, 42)).toBe(`/prod/42/${segment}`);
    expect(['en', 'ru', 'es'].filter(language => !translation(language, action!.labelKey!))).toEqual([]);

    const route = allRoutes(APP_ROUTES).find(candidate => candidate.path === `prod/:id/${segment}`);
    expect(route?.data).toMatchObject({batchUpload: true, privilege, entityPath: 'prod'});
  });

  it('keeps sending releases and articles to their own forms', () => {
    const controls = new ZxProdEditingControlsComponent();

    expect(controls.buildAddActionUrl('zxRelease.publicAdd', 42)).toBe('/prod/42/releases/add');
    expect(controls.buildAddActionUrl('pressArticle.publicReceive', 42)).toBe('/prod/42/articles/add');
  });
});
