import {ChangeDetectorRef} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {beforeEach, describe, expect, it} from 'vitest';
import {ZxMemberRoleEditorComponent} from './zx-member-role-editor.component';
import {MemberFields} from './zx-member-role-editor.models';

describe('ZxMemberRoleEditorComponent', () => {
  let editor: ZxMemberRoleEditorComponent;
  let submitted: MemberFields;

  beforeEach(() => {
    editor = new ZxMemberRoleEditorComponent({} as ChangeDetectorRef, {} as TranslateService);
    editor.availableRoles = ['unknown', 'code', 'music'];
    editor.fieldsChange.subscribe(fields => submitted = fields);
    editor.members = [{id: 7, title: 'Writer', startDate: '', endDate: '', roles: ['unknown']}];
    editor.ngOnChanges();
  });

  it('drops the unknown role once a known one is added', () => {
    editor.addRole(editor.editable[0].roles, 'code');

    expect([...editor.editable[0].roles]).toEqual(['code']);
    expect(submitted.roles['7']).toEqual(['code']);
  });

  it('does not offer the unknown role beside a known one', () => {
    expect(editor.availableFor(new Set(['code']), '')).toEqual(['music']);
  });

  it('submits the unknown role when no role is left', () => {
    editor.addRole(editor.editable[0].roles, 'code');
    editor.removeRole(editor.editable[0].roles, 'code');

    expect(submitted.roles['7']).toEqual(['unknown']);
  });
});
