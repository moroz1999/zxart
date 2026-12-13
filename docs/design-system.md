# Design System

The project follows a component-based approach for the design system.

## Core Principles

1. **CSS Variables Only**: All colors must be specified exclusively through CSS variables.
2. **Color System**: See [Colors](design-system/colors.md) for palette structure, semantic variables, and theming rules.
3. **Spacing System**: All distances (margins, paddings, gaps) must be multiples of 4 and set using variables: `--space-4`, `--space-8`, `--space-12`, `--space-16`, etc.
4. **Shadows**: See [Shadows](design-system/shadows.md) for available tokens and rules.
5. **Borders**: See [Borders](design-system/borders.md) for available tokens and rules.
5a. **Breakpoints**: See [Breakpoints](design-system/breakpoints.md) for SCSS breakpoints, Angular CDK constants, and mobile detection rules.
6. **No Hardcoded Palette in Components**: In component styles, it is forbidden to use base palette variables like `--blue-dark-500` directly. Use semantic variables like `--text-color`, `--zx-button-bg`, `--primary-500`, etc. If a needed semantic variable is missing, define it in the theme.
7. **Themes**: The project supports Dark (class `.dark-mode`), Light (class `.light-mode`), and automatic themes. Automatic mode has no explicit theme class and resolves through `prefers-color-scheme`. Always use semantic variables to ensure correct theme switching.
8. **Semantic Usage**: All components must be used semantically and for their intended purpose.
9. **Material UI — Phaseout Plan**: Material UI is being phased out entirely. No new Material imports are allowed anywhere.
    - **Phase 1 (current)**: Remove Material from `shared/ui` design system primitives. Use native/custom markup with theme variables.
    - **Phase 2**: Replace `MatDialog` with a custom overlay-based dialog using CDK.
    - **Phase 3**: Replace `MatIcon` with SVG icon system (`angular-svg-icon`, already partially done).
    - **Phase 4**: Replace remaining Material components (autocomplete, tree, chips, checkbox, etc.) with custom implementations.
    - **CDK is approved**: Angular CDK (`@angular/cdk`) is the approved foundation for overlays, drag-and-drop, accessibility, and positioning. Use `CdkConnectedOverlay` for popovers/dropdowns instead of CSS absolute positioning.
    - **PrimeNG** is legacy and must be replaced during refactoring.
10. **Button Design**: Application and feature components MUST use the `zx-button` component for interactive controls. Native `<button>` and `<a>` elements MUST NOT be used directly for controls there: use `zx-button` with `href` for links, `[square]="true"` for icon-only buttons, and `color="transparent"` for low-emphasis triggers. Atomic interaction components may own native markup when it is required for their semantic contract; this exception must be documented per component (for example, [zx-tabs](design-system/zx-tabs.md)).
11. **UI Components Usage**: Only components from the `shared/ui` directory (design system) should be used for building user interfaces to ensure consistency across the application. Direct usage of Material components in features is discouraged if a design system equivalent exists.
12. **Layout Rules**: All layout (spacing, alignment, positioning) must be implemented exclusively using design system components (like `zx-stack`, `zx-inline`, `zx-grid`, `zx-inset`, `zx-panel`) or approved utility directives. Business-level components MUST NOT implement layout with SCSS; `display: flex/grid`, `gap`, `padding`, and layout margins in SCSS are reserved for atomic UI kit components in `shared/ui` or for styling the external contour of a child component host. Manual `style` attributes for margins, paddings, and other layout properties are strictly forbidden. If elements are part of a common layout, layout components are preferred over individual margins. **Negative margins are PROHIBITED** — never use `calc(-1 * ...)` or any negative margin to break out of a parent's padding. For edge-to-edge content (e.g., tables) inside `zx-panel`, use `[contentBleed]="true"` instead. Use `padding="none"` only when the entire panel needs zero padding (e.g., image cards with no title).
    - **No wrapper elements**: If a component only wraps `<ng-content>`, use `:host` for all styling instead of adding a wrapper `<div>`. Apply classes via `@HostBinding('class')`. Wrapper elements are only justified when additional structural markup is needed beyond plain content projection.
    - **Parent/child styling boundary**: A parent component may only style the *external contour* of a child component host — meaning `min-width`, `max-width`, `margin`, `align-self`, `flex-grow`, and similar layout-affecting properties. A parent MUST NOT set internal properties on a child component's host: `padding`, `display`, `flex-direction`, `gap`, `font-size`, `overflow`, or any property that controls what happens *inside* the component. Internal layout and spacing belong to the component itself (in its own `:host` or inner element styles). If internal behavior must vary per usage context, expose it via `@Input()` props or CSS custom properties in the component's theme file — never by styling from outside.
13. **Loading States**: Every list or data-driven component MUST implement proper loading states:
    - **Initial load**: Display the concrete skeleton component that matches the target layout. Never use a skeleton facade that imports multiple variants. Never show empty containers or spinners for initial page loads.
    - **Pagination/reload**: Mark the refreshed content with the `zxLoadingState` directive (dim, soft blur, overlay spinner) and pass the same flag to `zx-pagination` so its controls lock. See [Loading states](design-system/loading-states.md).
    - **Error states**: Display user-friendly error messages with retry options.
14. **Typography System**: See [Typography](design-system/typography.md) for all directives, usage rules, and how to choose between similar styles.
15. **Overlays and Popovers**: Use CDK `CdkConnectedOverlay` for all popover/dropdown/tooltip overlays. CSS `position: absolute` within `position: relative` hosts is forbidden for overlay patterns — it stretches parent layout. CDK handles positioning, scroll-aware repositioning, and backdrop closing automatically.

## Reusable Subcomponents

1. **Legacy Components**: Legacy components and their variables must not be modified.
2. **Subcomponents**: To maintain consistency and reduce code duplication, repeating UI patterns must be extracted into standalone templates or components.
3. **Shared UI Components**: All design system components are located in `ng-zxart/src/app/shared/ui/`.

## Components

All design system components are in `ng-zxart/src/app/shared/ui/`.

- [zx-panel](design-system/zx-panel.md) — universal layout container
- [zx-hero](design-system/zx-hero.md) — entity hero panel and its slot standard (`zx-hero-title`, `zx-hero-bar`, `zx-facts`, `zx-location`, `zx-counters`, `zx-meta-row`, `zx-ext-links`, `zx-credits-row`)
- [zx-callout](design-system/zx-callout.md) — recessed accent inset box (left rule), optional full-area link
- [zx-stack](design-system/zx-stack.md) — vertical flexbox layout container
- [zx-inline](design-system/zx-inline.md) — horizontal flexbox layout container
- [zx-page-layout](design-system/zx-page-layout.md) — routed-page header and content-block layout
- [zx-screenshots-grid](design-system/zx-screenshots-grid.md) — screenshot thumbnail grid layout directive
- [zx-grid](design-system/zx-grid.md) — CSS Grid-based layout container; use `zxGridItem` directive on children for asymmetric column spans
- [zx-inset](design-system/zx-inset.md) — restricted padding layout container
- [zx-sidebar-layout](design-system/zx-sidebar-layout.md) — sticky companion column beside the main page content
- [zx-table](design-system/zx-table.md) — table wrapper with edge-to-edge rows
- [zx-tabs](design-system/zx-tabs.md) — tab navigation and active content outlet
- [zx-pixel-zoom](design-system/zx-pixel-zoom.md) — pixel-art image at an exact size with a hover loupe and wheel zoom
- [zx-toggle](design-system/zx-toggle.md) — segmented control picking one of a few options; usable as a form control
- [zx-tree](design-system/zx-tree.md) — collapsible tree of rows with caller-supplied row actions
- [zx-steps](design-system/zx-steps.md) — vertical list of process steps with a status marker each
- [zx-list-item](design-system/zx-list-item.md) — pickable row with a second line and trailing actions
- `zx-chip` — pill label; `variant` `opaque` \| `filled` \| `mono` \| `mono-outline`, `color` `neutral` \| `primary` \| `danger` \| `artist` \| `code` \| `intro`; `danger` only for failures
- [zx-button](design-system/zx-button.md) — button with colors and sizes
- [zx-button-controls](design-system/zx-button-controls.md) — wrapper for button groups
- [zx-pagination](design-system/zx-pagination.md) — page navigation
- [zx-nav-chips](design-system/zx-nav-chips.md) — strip of link chips (A–Z letters, years) with one active
- [zx-filter-picker](design-system/zx-filter-picker.md) — popover filter with checkboxes
- [zx-multi-select-filter](design-system/zx-multi-select-filter.md) — inline multi-select with search, chips and a (optionally grouped) checkbox list
- [zx-form](design-system/zx-form.md) — form layout family: `[zxForm]` directive, fields, labels, fieldsets, sections, actions
- `zx-import-origins-editor` — rows of portal + id an imported entity carries, with an add button; see [features/imported-entities.md](features/imported-entities.md)
- [zx-user](design-system/zx-user.md) — user name with status badges
- [Skeletons](design-system/skeletons.md) — loading placeholders
- [Loading states](design-system/loading-states.md) — non-destructive content refresh feedback
- [zx-spinner](design-system/zx-spinner.md) — compact loading spinner
- [zxTooltip](design-system/zx-tooltip.md) — floating tooltip directive that follows the cursor
- [zx-icon-popover](design-system/zx-icon-popover.md) — icon trigger with a CDK popover stack for compact contextual actions
- [zx-rating](design-system/zx-rating.md) — interactive 5-star rating with hover preview
- [zx-item-controls](design-system/zx-item-controls.md) — unified vote + playlist (favourites) controls row
- [zx-item-data](design-system/zx-item-data.md) — grouped key-value information panel
- `zx-preformatted` — text laid out on a fixed-width grid (`pre` element, monospace face, wrapped lines, own horizontal scroll); `[html]` switches the content from text to sanitized markup
- [zx-editing-controls](design-system/zx-editing-controls.md) — privilege-gated legacy action buttons
- [zx-release-type-badge](design-system/zx-release-type-badge.md) — compact colored release type badge
- [zx-medal](design-system/zx-medal.md) — compact circular placement badge
- `zx-prod-block` — product block used by `zx-prods-list` for prod grids and related prod lists
- [zxProdsGrid](design-system/zx-prods-grid.md) — fixed-width product card grid layout directive
- [zxPicturesGrid](design-system/zx-pictures-grid.md) — responsive picture grid layout directive
- [Dialogs](design-system/zx-dialog.md) — CDK dialog pattern, backdrop rules, panel classes
- [zx-close-button](design-system/zx-close-button.md) — the one close / dismiss control: sizes, `round`, `overlay` over media
