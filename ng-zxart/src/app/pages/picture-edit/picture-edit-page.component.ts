import {CommonModule} from '@angular/common';
import {HttpErrorResponse} from '@angular/common/http';
import {ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit} from '@angular/core';
import {FormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {map, Observable, Subscription} from 'rxjs';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {ZxButtonComponent} from '../../shared/ui/zx-button/zx-button.component';
import {ZxCheckboxFieldComponent} from '../../shared/ui/zx-checkbox-field/zx-checkbox-field.component';
import {ZxControlErrorsComponent} from '../../shared/ui/zx-form/zx-control-errors/zx-control-errors.component';
import {ZxFormActionsComponent} from '../../shared/ui/zx-form/zx-form-actions/zx-form-actions.component';
import {ZxFormControlComponent} from '../../shared/ui/zx-form/zx-form-control/zx-form-control.component';
import {ZxFormFieldComponent} from '../../shared/ui/zx-form/zx-form-field/zx-form-field.component';
import {ZxFormLabelComponent} from '../../shared/ui/zx-form/zx-form-label/zx-form-label.component';
import {ZxFormMessageComponent} from '../../shared/ui/zx-form/zx-form-message/zx-form-message.component';
import {ZxFormRowComponent} from '../../shared/ui/zx-form/zx-form-row/zx-form-row.component';
import {ZxFormDirective} from '../../shared/ui/zx-form/zx-form.directive';
import {ZxInputComponent} from '../../shared/ui/zx-input/zx-input.component';
import {ZxTagsFieldComponent} from '../../shared/ui/zx-tags-field/zx-tags-field.component';
import {ZxTextareaComponent} from '../../shared/ui/zx-textarea/zx-textarea.component';
import {ZxEntityAutocompleteComponent} from '../../shared/ui/zx-entity-autocomplete/zx-entity-autocomplete.component';
import {ZxMultiEntityAutocompleteComponent} from '../../shared/ui/zx-multi-entity-autocomplete/zx-multi-entity-autocomplete.component';
import {ImageUploadChange, ZxImageUploadComponent} from '../../shared/ui/zx-image-upload/zx-image-upload.component';
import {ZxFileUploadComponent} from '../../shared/ui/zx-file-upload/zx-file-upload.component';
import {ZxFormSectionComponent} from '../../shared/ui/zx-form/zx-form-section/zx-form-section.component';
import {ZxCheckboxGroupComponent} from '../../shared/ui/zx-checkbox-group/zx-checkbox-group.component';
import {ZxButtonControlsComponent} from '../../shared/ui/zx-button-controls/zx-button-controls.component';
import {ZxSpinnerComponent} from '../../shared/ui/zx-spinner/zx-spinner.component';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';
import {ZxDeleteEntityButtonComponent} from '../../shared/ui/zx-delete-entity-button/zx-delete-entity-button.component';
import {PictureDataApiService} from '../../shared/api/picture-data-api.service';
import {EntityChangeResult} from '../../shared/models/entity-change-result';
import {ZxSelectComponent, ZxSelectOption} from '../../shared/ui/zx-select/zx-select.component';
import {EntityRef} from '../../shared/models/entity-ref';
import {nonEmptyArray} from '../../shared/utils/non-empty-array.validator';
import {enumDefaultValue} from '../../shared/utils/enum-default';
import {EnumOption, FormParentRef, PictureFileFormatRule} from '../../shared/models/form-data-response';
import {FileUploadField, FormFieldValue} from '../../shared/models/form-save';
import {ZxFileSelectorComponent} from '../../shared/ui/zx-file-selector/zx-file-selector.component';
import {FormDataApiService} from '../../shared/services/form-data-api.service';
import {FormSaveApiService} from '../../shared/services/form-save-api.service';
import {
  NativePictureFileValidationMessage,
  nativePictureFileRequirements,
  validateNativePictureFiles,
} from './native-picture-file.validator';

/**
 * expectedFields preserved unchanged on save until they get dedicated UI.
 * Backend-driven enums (border/compo/type/rotation/palette) are plain text
 * stored on the element, so passthrough keeps them. Image/file chunks (image,
 * inspired, inspired2, sequence, exeFile) keep the existing file when omitted.
 */
const PASSTHROUGH_FIELDS: string[] = [];

/** Fixed border-colour enum (ZX Spectrum colour indexes), labelled by `spectrum-color.<index>`. */
const BORDER_COLOR_INDEXES: readonly string[] = ['0', '1', '2', '3', '4', '5', '6', '7'];

/** Fixed rotation enum (degrees). */
const ROTATION_OPTIONS: ZxSelectOption[] = [
  {value: '0', label: '0'},
  {value: '90', label: '90'},
  {value: '180', label: '180'},
  {value: '270', label: '270'},
];

/** Routed page for `picture/:id/edit` and for batch upload from an author or party. */
@Component({
  selector: 'zx-picture-edit-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TranslateModule,
    ZxButtonComponent,
    ZxCheckboxFieldComponent,
    ZxControlErrorsComponent,
    ZxFormActionsComponent,
    ZxFormControlComponent,
    ZxFormFieldComponent,
    ZxFormLabelComponent,
    ZxFormMessageComponent,
    ZxFormRowComponent,
    ZxFormDirective,
    ZxInputComponent,
    ZxTagsFieldComponent,
    ZxTextareaComponent,
    ZxSelectComponent,
    ZxEntityAutocompleteComponent,
    ZxMultiEntityAutocompleteComponent,
    ZxImageUploadComponent,
    ZxFileUploadComponent,
    ZxFileSelectorComponent,
    ZxFormSectionComponent,
    ZxCheckboxGroupComponent,
    ZxButtonControlsComponent,
    ZxSpinnerComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
    ZxDeleteEntityButtonComponent,
  ],
  templateUrl: './picture-edit-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PictureEditPageComponent implements OnInit, OnDestroy {
  readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', Validators.required),
    authors: this.fb.nonNullable.control<EntityRef[]>([], nonEmptyArray),
    /** Batch mode only: the uploaded files, validated like any other required field. */
    batchFiles: this.fb.nonNullable.control<File[]>([]),
    originalAuthors: this.fb.nonNullable.control<EntityRef[]>([]),
    party: this.fb.control<EntityRef | null>(null),
    partyplace: this.fb.nonNullable.control(''),
    compo: this.fb.nonNullable.control<string>(''),
    type: this.fb.nonNullable.control<string>(''),
    border: this.fb.nonNullable.control<string>('0'),
    rotation: this.fb.nonNullable.control<string>('0'),
    palette: this.fb.nonNullable.control<string>(''),
    year: this.fb.nonNullable.control(''),
    prod: this.fb.control<EntityRef | null>(null),
    tags: this.fb.nonNullable.control<string[]>([]),
    description: this.fb.nonNullable.control(''),
    denyVoting: this.fb.nonNullable.control(false),
    denyComments: this.fb.nonNullable.control(false),
  });

  readonly titleMessages = {required: 'picture-form.error-title-required'};
  readonly authorsMessages = {required: 'picture-form.error-authors-required'};
  readonly batchFilesMessages = {required: 'picture-form.error-files-required'};
  readonly borderOptions$: Observable<ZxSelectOption[]> = this.translate
    .stream(BORDER_COLOR_INDEXES.map(index => `spectrum-color.${index}`))
    .pipe(map((labels: Record<string, string>) => BORDER_COLOR_INDEXES.map(index => ({
      value: index,
      label: labels[`spectrum-color.${index}`],
    }))));
  readonly rotationOptions = ROTATION_OPTIONS;

  /** Image fields shown with zx-image-upload (all imageDataChunk on zxPicture). */
  readonly imageFields: readonly string[] = ['image', 'inspired', 'inspired2', 'sequence'];
  readonly imageAccept: Record<string, string> = {
    image: '',
    inspired: 'image/*',
    inspired2: 'image/*',
    sequence: 'image/*',
  };

  loading = true;
  submitting = false;
  errorMessage = '';
  errorMessageParams: Record<string, string> = {};
  nativeFileError: NativePictureFileValidationMessage | null = null;
  /** Batch mode uploads several pictures at once and has no element of its own. */
  batchUpload = false;
  enums: Record<string, EnumOption[]> = {};
  pictureFileRules: Record<string, PictureFileFormatRule> = {};
  imageUrls: Record<string, string> = {};
  fileNames: Record<string, string> = {};
  readonly emptyFiles = [];
  readonly emptyImageFields: readonly string[] = [];

  /** Where the user lands once the picture is deleted. */
  readonly deleteReturnUrl = '/pictures';
  readonly deleteRequest = (id: number): Observable<EntityChangeResult> => this.pictureDataApi.delete(id);

  elementId = 0;
  /** Element the batch upload was started from (author, party or production). */
  private parentId = 0;
  private returnUrl = '/pictures';
  private batchFiles: File[] = [];
  private passthrough: Record<string, FormFieldValue> = {};
  /** Pending file change per image field (replace and/or remove). */
  private fileChanges: Record<string, ImageUploadChange> = {};
  private readonly subscriptions = new Subscription();

  constructor(
    private readonly pictureDataApi: PictureDataApiService,
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    private readonly formData: FormDataApiService,
    private readonly formSave: FormSaveApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly translate: TranslateService,
  ) {}

  ngOnInit(): void {
    this.batchUpload = this.route.snapshot.data['batchUpload'] === true;
    if (this.batchUpload) {
      // the batch title is optional: each picture falls back to its file name
      this.form.controls['title'].clearValidators();
      this.form.controls['title'].updateValueAndValidity();
      this.form.controls['batchFiles'].setValidators(nonEmptyArray);
      this.form.controls['batchFiles'].updateValueAndValidity();
      this.parentId = Number(this.route.snapshot.paramMap.get('id')) || 0;
      this.returnUrl = `/${this.route.snapshot.data['entityPath']}/${this.parentId}`;
    } else {
      this.elementId = Number(this.route.snapshot.paramMap.get('id')) || 0;
      this.returnUrl = `/picture/${this.elementId}`;
    }
    this.subscriptions.add(
      this.form.controls['type'].valueChanges.subscribe(() => {
        this.updateNativeFileAccept();
        this.updateNativeFileError();
      }),
    );
    const formData$ = this.batchUpload
      ? this.formData.loadCreate('pictureBatch', ['party', 'prod'], undefined, this.parentId)
      : this.formData.load(this.elementId, ['party', 'prod']);
    this.subscriptions.add(
      formData$.subscribe({
        next: data => {
          if (data.errorMessage) {
            this.loading = false;
            this.errorMessage = data.errorMessage;
            this.cdr.markForCheck();
            return;
          }
          this.pageMetadata.applyFormTitle(this.route.snapshot, data.entityTitle);
          this.pictureFileRules = data.pictureFileRules;
          this.form.patchValue({
            title: String(data.fields[this.batchUpload ? 'pictureTitle' : 'title'] ?? ''),
            authors: data.authorRefs,
            originalAuthors: data.originalAuthorRefs,
            party: data.refs['party'] ?? null,
            partyplace: String(data.fields['partyplace'] ?? ''),
            compo: String(data.fields['compo'] ?? ''),
            type: enumDefaultValue(data.enums['type'], String(data.fields['type'] ?? '')),
            border: String(data.fields['border'] ?? '0') || '0',
            rotation: String(data.fields['rotation'] ?? '0') || '0',
            palette: String(data.fields['palette'] ?? ''),
            year: String(data.fields['year'] ?? ''),
            prod: data.refs['prod'] ?? null,
            tags: data.tags,
            description: String(data.fields['description'] ?? ''),
            denyVoting: !!Number(data.fields['denyVoting']),
            denyComments: !!Number(data.fields['denyComments']),
          });
          this.prefillFromParent(data.parent ?? null);
          this.enums = data.enums;
          this.imageUrls = data.images;
          this.fileNames = data.files;
          this.updateNativeFileError();
          for (const field of PASSTHROUGH_FIELDS) {
            this.passthrough[field] = data.fields[field] ?? '';
          }
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: (err: HttpErrorResponse) => {
          this.loading = false;
          this.errorMessage = err.error?.errorMessage ?? 'picture-form.error-load';
          this.cdr.markForCheck();
        },
      }),
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }

  onImageChanged(field: string, change: ImageUploadChange): void {
    this.fileChanges[field] = change;
    if (field === 'image') {
      this.updateNativeFileError();
    }
  }

  /**
   * An upload started from an author, party or production page belongs to that
   * element, so the matching field is filled in for the whole batch.
   */
  private prefillFromParent(parent: FormParentRef | null): void {
    if (!this.batchUpload || parent === null) {
      return;
    }
    const ref: EntityRef = {id: parent.id, title: parent.title};
    if (parent.structureType === 'author' || parent.structureType === 'authorAlias') {
      this.form.controls['authors'].setValue([ref]);
    } else if (parent.structureType === 'party') {
      this.form.controls['party'].setValue(ref);
    } else if (parent.structureType === 'zxProd' || parent.structureType === 'zxRelease') {
      this.form.controls['prod'].setValue(ref);
    }
  }

  onBatchFiles(files: File[]): void {
    this.batchFiles = files;
    this.form.controls['batchFiles'].setValue(files);
    this.updateNativeFileError();
  }

  onSubmit(): void {
    this.updateNativeFileError();
    if (this.nativeFileError !== null) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.errorMessage = '';
    this.errorMessageParams = {};
    const value = this.form.getRawValue();
    const files: FileUploadField[] = Object.entries(this.fileChanges).map(([field, change]) => ({
      field,
      file: change.file,
      remove: change.removed,
    }));
    const commonFields = {
      author: value.authors.map((ref: EntityRef) => String(ref.id)),
      originalAuthor: value.originalAuthors.map((ref: EntityRef) => String(ref.id)),
      party: value.party ? String(value.party.id) : '',
      partyplace: value.partyplace,
      compo: value.compo,
      type: value.type,
      border: value.border,
      rotation: value.rotation,
      palette: value.palette,
      year: value.year,
      prod: value.prod ? String(value.prod.id) : '',
      tags: value.tags,
      description: value.description,
      denyVoting: value.denyVoting ? '1' : '',
      denyComments: value.denyComments ? '1' : '',
    };
    const save$ = this.batchUpload
      ? this.formSave.create(
        'pictureBatch',
        {fileSelectors: {image: this.batchFiles}, fields: {...commonFields, pictureTitle: value.title}},
        undefined,
        this.parentId,
      )
      : this.formSave.save(this.elementId, {
        files,
        fields: {...this.passthrough, ...commonFields, title: value.title},
      });
    this.subscriptions.add(
      save$.subscribe({
        next: result => {
          if (result.id <= 0) {
            this.submitting = false;
            this.errorMessage = result.errorMessage ?? 'picture-form.error-save';
            this.errorMessageParams = result.errorParameters
              ? nativePictureFileRequirements(result.errorParameters).params
              : {};
            this.cdr.markForCheck();
            return;
          }
          this.router.navigateByUrl(`/picture/${result.id}`);
        },
        error: (err: HttpErrorResponse) => {
          this.submitting = false;
          this.errorMessage = err.error?.errorMessage ?? 'picture-form.error-save';
          this.errorMessageParams = err.error?.errorParameters
            ? nativePictureFileRequirements(err.error.errorParameters).params
            : {};
          this.cdr.markForCheck();
        },
      }),
    );
  }

  private updateNativeFileError(): void {
    const rule = this.pictureFileRules[this.form.controls['type'].value];
    if (!rule) {
      this.nativeFileError = null;
      return;
    }

    const imageFile = this.fileChanges['image']?.file;
    const files = this.batchUpload
      ? this.batchFiles
      : imageFile === null || imageFile === undefined ? [] : [imageFile];
    this.nativeFileError = validateNativePictureFiles(files, rule);
  }

  private updateNativeFileAccept(): void {
    const rule = this.pictureFileRules[this.form.controls['type'].value];
    this.imageAccept['image'] = rule?.extensions.map(extension => `.${extension}`).join(',') ?? '';
  }
}
