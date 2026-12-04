# Skeletons

Angular loading placeholders must use concrete standalone skeleton components. Import only the skeleton that matches the current template.

Every skeleton component uses `ZxSkeletonVisibilityDirective` as a host directive. The directive sets `visibility: hidden` while the host is outside the viewport so off-screen skeleton animations do not consume rendering resources.

Do not add a facade skeleton component that imports multiple variants.

## Components

- `zx-active-authors-skeleton`
- `zx-article-preview-skeleton`
- `zx-breadcrumbs-skeleton`
- `zx-card-skeleton`
- `zx-author-details-skeleton`
- `zx-authors-table-skeleton`
- `zx-comment-skeleton`
- `zx-group-details-skeleton`
- `zx-groups-table-skeleton`
- `zx-picture-card-skeleton`
- `zx-picture-details-skeleton`
- `zx-picture-grid-skeleton`
- `zx-picture-related-section-skeleton`
- `zx-press-details-skeleton`
- `zx-parties-list-skeleton`
- `zx-party-details-skeleton`
- `zx-prod-details-skeleton`
- `zx-prods-list-skeleton`
- `zx-prods-category-skeleton`
- `zx-release-details-skeleton`
- `zx-row-skeleton`
- `zx-screenshot-grid-skeleton`
- `zx-search-groups-skeleton`
- `zx-stats-section-skeleton`
- `zx-tags-cloud-skeleton`
- `zx-text-skeleton`
- `zx-tune-details-skeleton`
- `zx-tune-table-skeleton`
- `zx-skeleton-bone`

`zx-skeleton-bone` supports `inline=true` when a text placeholder must participate in the same line box as the content it represents.

## Structural Mimicry Rule

A skeleton must mirror the structure of the block it replaces as closely as possible: same number of elements, same hierarchy, same shapes and proportions, same gaps and paddings.

A skeleton that replaces a grid must reuse that grid's layout directive as a host directive (`zx-prods-list-skeleton` uses `ZxProdsGridDirective`, `zx-screenshot-grid-skeleton` uses `ZxScreenshotsGridDirective`) instead of re-declaring `grid-template-columns`. Copied track definitions drift from the real grid and break at the breakpoints nobody re-checks. Cells sized by an aspect ratio in the real grid take the same ratio in the skeleton, never a fixed pixel height.

Metrics that mirror another component must be aliased in the skeleton's own theme file (`--zx-prods-list-skeleton-body-padding: var(--zx-inset-padding-lg)`), never hardcoded.

A skeleton that stands in for a line of text takes its height from a real line
box — a bone wrapping a hidden word at the mirrored font size — instead of a
fixed pixel height, so it keeps the exact height of the text it replaces and
nothing below it moves. `zx-breadcrumbs-skeleton` works that way.

If no existing skeleton fits the target layout, add a new tailored skeleton instead of reusing a generic one.

## Sections that fetch on demand

A section that starts its fetch from a viewport trigger renders its skeleton from
the moment it mounts, not from the moment the request goes out — the condition is
"not loaded yet", never "a request is in flight". Between mounting and the trigger
firing there is at least one frame, and a section that renders nothing in it
collapses to its padding and drags everything below it up and back down.
