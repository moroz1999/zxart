import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  Inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';
import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {ZxButtonComponent} from '../../../../shared/ui/zx-button/zx-button.component';
import {ZxButtonControlsComponent} from '../../../../shared/ui/zx-button-controls/zx-button-controls.component';
import {ZxDialogComponent} from '../../../../shared/ui/zx-dialog/zx-dialog.component';
import {ZxListItemComponent} from '../../../../shared/ui/zx-list-item/zx-list-item.component';
import {ZxPanelComponent} from '../../../../shared/ui/zx-panel/zx-panel.component';
import {ZxExtLinksComponent, ZxExtLinkDto} from '../../../../shared/ui/zx-ext-links/zx-ext-links.component';
import {ZxCloseButtonComponent} from '../../../../shared/ui/zx-close-button/zx-close-button.component';
import {TextDirective} from '../../../../shared/ui/typography/directives/text.directive';
import {EmulatorEngine, EmulatorType, ScreenSelection} from '../../engines/emulator-engine';
import {EmulatorError} from '../../engines/emulator-error';
import {Zx81Engine} from '../../engines/zx81.engine';
import {TsconfEngine} from '../../engines/tsconf.engine';
import {SamcoupeEngine} from '../../engines/samcoupe.engine';
import {ZxNextEngine} from '../../engines/zxnext.engine';
import {BetaDiskEngine} from '../../engines/beta-disk.engine';
import {Zxm8Engine} from '../../engines/zxm8.engine';
import {EMULATOR_HOMEPAGES, EmulatorHomepage} from '../../models/emulator-homepage';
import {LaunchFileDto} from '../../models/launch-file.dto';
import {EmulatorScreenshotService} from '../../services/emulator-screenshot.service';
import {AnalyticsService} from '../../../../shared/services/analytics.service';

export interface EmulatorDialogData {
  emulatorType: EmulatorType;
  fileUrl: string;
  /** Path inside the release file of the program to start, for emulators that mount the whole release. */
  launchFilePath?: string;
  /** Every file the release can be started from; of several, the visitor picks one. */
  launchFiles?: LaunchFileDto[];
  /** The hardware the release needs, which decides the sound cards a machine is fitted with. */
  hardware?: string[];
  /** Prod or release element the captured screenshot is attached to. */
  uploadElementId?: number;
  canScreenshot?: boolean;
  /** The emulator alone over the whole screen, as on a phone, where a dialog leaves it no room. */
  immersive?: boolean;
}

const F2_SCREENSHOT_DELAY_MS = 300;

@Component({
  selector: 'zx-emulator-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslateModule,
    ZxDialogComponent,
    ZxButtonComponent,
    ZxButtonControlsComponent,
    ZxExtLinksComponent,
    ZxListItemComponent,
    ZxPanelComponent,
    ZxCloseButtonComponent,
    TextDirective,
  ],
  templateUrl: './zx-emulator-dialog.component.html',
  styleUrl: './zx-emulator-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {'[class.zx-emulator-dialog--immersive]': 'immersive'},
})
export class ZxEmulatorDialogComponent implements OnInit, OnDestroy {
  @ViewChild('canvas', {static: true}) canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasWrap', {static: true}) canvasWrapRef!: ElementRef<HTMLElement>;

  screenshotSelection: ScreenSelection = 'shown';
  loading = false;
  /** The files to choose from, while the visitor has not chosen one yet. */
  launchChoices: LaunchFileDto[] = [];
  error: string | null = null;
  /** What a slow start is doing right now, as a translation key and its parameters. */
  statusKey: string | null = null;
  statusParams: Record<string, unknown> | undefined;
  /** A failure the person is meant to read, in their own language. */
  errorKey: string | null = null;
  errorParams: Record<string, unknown> | undefined;
  /** The emulator's own home page, credited at the bottom of the dialog. */
  homepageLinks: ZxExtLinkDto[] = [];

  private engine: EmulatorEngine | null = null;

  constructor(
    @Inject(DIALOG_DATA) public data: EmulatorDialogData,
    private dialogRef: DialogRef<void, ZxEmulatorDialogComponent>,
    private screenshotService: EmulatorScreenshotService,
    private cdr: ChangeDetectorRef,
    private analytics: AnalyticsService,
    private host: ElementRef<HTMLElement>,
  ) {}

  get immersive(): boolean {
    return !!this.data.immersive;
  }

  get showSamcoupeNote(): boolean {
    return this.data.emulatorType === 'samcoupe';
  }

  /** The engine draws its own interface in the wrapper, so the canvas stays out of the way. */
  get rendersOwnUi(): boolean {
    return this.engine?.rendersOwnUi ?? false;
  }

  /** The screens the engine lets the person choose between for F2. */
  get screenSelections(): ReadonlyArray<ScreenSelection> {
    return this.data.canScreenshot ? this.engine?.screenSelections ?? [] : [];
  }

  ngOnInit(): void {
    if (this.immersive) {
      // Still inside the tap that opened the emulator, which is what lets a
      // page go full screen; a phone that has no such thing keeps the dialog
      // over the whole page
      void this.host.nativeElement.requestFullscreen?.().catch(() => undefined);
    }
    const homepage: EmulatorHomepage | null = EMULATOR_HOMEPAGES[this.data.emulatorType];
    this.homepageLinks = homepage ? [{url: homepage.url, label: homepage.name}] : [];
    const launchFiles = this.data.launchFiles ?? [];
    if (launchFiles.length > 1) {
      this.launchChoices = launchFiles;
      return;
    }
    this.start(this.data.fileUrl, this.data.launchFilePath);
  }

  onLaunchFilePicked(file: LaunchFileDto): void {
    this.launchChoices = [];
    this.start(file.playUrl, file.path);
  }

  ngOnDestroy(): void {
    this.engine?.destroy();
    this.engine = null;
  }

  setFullscreen(): void {
    this.engine?.setFullscreen();
  }

  /** Only engines that can reboot in place offer it. */
  get canRestart(): boolean {
    return !this.loading && !this.error && !this.errorKey && !!this.engine?.restart;
  }

  restart(): void {
    this.engine?.restart?.();
  }

  close(): void {
    this.dialogRef.close();
  }

  @HostListener('window:keydown.F2', ['$event'])
  onF2(event: KeyboardEvent): void {
    if (!this.data.uploadElementId || !this.data.canScreenshot) {
      return;
    }
    event.preventDefault();
    this.takeScreenshot();
  }

  private takeScreenshot(): void {
    const elementId = this.data.uploadElementId;
    const engine = this.engine;
    if (!elementId || !this.data.canScreenshot || !engine?.captureScreenshot) {
      return;
    }
    const selection = this.screenshotSelection;
    setTimeout(() => {
      void engine.captureScreenshot!(selection).then(screenshot => {
        if (!screenshot) {
          return;
        }
        this.screenshotService.upload(screenshot, elementId).subscribe({
          error: err => console.error('Emulator screenshot upload failed:', err),
        });
      });
    }, F2_SCREENSHOT_DELAY_MS);
  }

  private start(fileUrl: string, launchFilePath?: string): void {
    this.loading = true;
    this.engine = this.createEngine(this.data.emulatorType);
    this.engine
      .start(this.canvasRef.nativeElement, fileUrl, this.canvasWrapRef.nativeElement, {
        launchFilePath,
        hardware: this.data.hardware,
        onScreenshotKey: () => this.takeScreenshot(),
        onStatus: (key, params) => {
          this.statusKey = key;
          this.statusParams = params;
          this.cdr.markForCheck();
        },
      })
      .then(() => {
        this.loading = false;
        this.statusKey = null;
        this.cdr.markForCheck();
        this.analytics.reachGoal('emulatorstart');
      })
      .catch((err: unknown) => {
        this.loading = false;
        if (err instanceof EmulatorError) {
          this.errorKey = err.translationKey;
          this.errorParams = err.params;
        } else {
          this.error = err instanceof Error ? err.message : String(err);
        }
        this.cdr.markForCheck();
      });
  }

  private createEngine(type: EmulatorType): EmulatorEngine {
    switch (type) {
      case 'zx81': return new Zx81Engine();
      case 'tsconf': return new TsconfEngine();
      case 'samcoupe': return new SamcoupeEngine();
      case 'zxnext': return new ZxNextEngine();
      case 'atm':
      case 'profi':
      case 'pentevo':
      case 'sprinter': return new BetaDiskEngine(type);
      case 'zxm8': return new Zxm8Engine();
    }
  }
}
