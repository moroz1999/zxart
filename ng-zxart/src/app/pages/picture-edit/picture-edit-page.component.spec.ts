import {ChangeDetectorRef} from '@angular/core';
import {FormBuilder} from '@angular/forms';
import {ActivatedRoute, convertToParamMap, Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {of} from 'rxjs';
import {describe, expect, it, vi} from 'vitest';
import {PictureDataApiService} from '../../shared/api/picture-data-api.service';
import {FormDataApiService} from '../../shared/services/form-data-api.service';
import {FormSaveApiService} from '../../shared/services/form-save-api.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {PictureEditPageComponent} from './picture-edit-page.component';

const EMPTY_FORM = {
  entityTitle: '', fields: {}, refs: {}, enums: {}, images: {}, files: {},
  authorRefs: [], originalAuthorRefs: [], tags: [], pictureFileRules: {},
};

function batchUploadFrom(parent: {id: number; title: string; structureType: string}): PictureEditPageComponent {
  const route = {snapshot: {data: {batchUpload: true, entityPath: 'prod'}, paramMap: convertToParamMap({id: String(parent.id)})}};
  const page = new PictureEditPageComponent(
    {} as PictureDataApiService,
    new FormBuilder(),
    route as unknown as ActivatedRoute,
    {navigateByUrl: vi.fn()} as unknown as Router,
    {markForCheck: vi.fn()} as unknown as ChangeDetectorRef,
    {loadCreate: () => of({...EMPTY_FORM, parent})} as unknown as FormDataApiService,
    {} as FormSaveApiService,
    {applyFormTitle: vi.fn()} as unknown as PageMetadataService,
    {instant: (key: string) => key, stream: () => of({})} as unknown as TranslateService,
  );
  page.ngOnInit();
  return page;
}

describe('PictureEditPageComponent batch upload', () => {
  it.each(['zxProd', 'zxRelease'])('started from a %s has it chosen already', structureType => {
    const page = batchUploadFrom({id: 42, title: 'Elite', structureType});

    expect(page.errorMessage).toBe('');
    expect(page.form.controls.prod.value).toEqual({id: 42, title: 'Elite'});
  });
});
