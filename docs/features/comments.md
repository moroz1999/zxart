# Comments — implementation

Domain rules: [../domain/comments.md](../domain/comments.md).

## Business Logic
- **Authorization**: Only authorized users can post comments.
- **Targets**: Comments can be attached to various entities (prods, releases, pictures, tunes, authors, etc.) or other comments (replies).
- **Editing and Deletion**:
    - Editing is decided by `CommentsService::updateComment()` and mirrored as `canEdit` by `CommentsTransformer::transformToDto()`:
        - **Author**: can edit only within `EDIT_LIMIT` (default 2 hours), although they hold `publicForm` on their comment.
        - **Non-author with `publicForm`**: can edit at any time. `developers` and `Catalogues managers` hold `comment.publicForm` on the public root (the admin panel's grants sit on the admin root, which public requests do not compile).
        - `publicReceive` decides nothing here: every registered visitor holds it on the public root.
    - **Retranslation**: whoever holds `publicForm` on a comment gets `canRetranslate` and may `POST /comments-data/` with `action=retranslate` (`CommentsService::retranslateComment()`). It calls `CommentTranslationAiService` synchronously with `gpt-4.1` (the batch uses `gpt-4o-mini`, which at its low temperature would repeat the same translation), writes `CommentTranslationDto::columns()` through the element (so its cache is dropped by `persistElementData()`), clears `LatestCommentsCache`, and answers the comment in the requested `lang`. A failed translation answers `502` and leaves the old one.
    - **Handled mark**: `module_comment.handled`, set with `action=setHandled` (`CommentsService::setHandled()`). The right is `comment.markHandled` on the public root, held by `developers`, `Catalogues managers` and `AI assistant users`. `CommentDto::handled` is `null` for everybody else and in the shared latest-comments list, so the client shows nothing; `updateComment()` resets it.
    - Deletion rules differ by actor:
        - **Author**: can delete only within `EDIT_LIMIT`.
        - **Non-author with `delete` privilege** (moderator/admin): can always delete any comment, regardless of the time window.
    - When a comment is deleted, all its replies are deleted automatically. This is handled by the CMS core (`deleteElementData`), which recursively traverses `structure` links.
- **Author Information**:
    - The `author` field in `commentElement` is deprecated. 
    - Real author information is stored via a link of type `author` to a `user` element.
    - If a user is anonymous, the deprecated `author` field might still contain a name.
    - API responses may contain `author = null` when both linked user and legacy author name are missing; clients must handle this case and skip author rendering.
- **Content**:
    - Comment content is plain text. `CommentContentPurifier` runs HTMLPurifier with an empty allowed-element set over everything `CommentsService::addComment()` and `updateComment()` receive: tags are removed and their text kept, `script` and `style` go with their text, bare angle brackets become entities. A comment that is only markup is rejected as empty.
        - This has to happen in the service: assigning `$commentElement->content` goes through `structureElement::__set()` → `textareaDataChunk::setExternalValue()`, which writes straight to storage. Only the form path (`importExternalData()` → `convertFormToStorage()`) escapes on its own.
    - URLs in comment content are automatically converted into clickable HTML links on output, so submitted `<a>` tags would collide with that and are removed too.
    - To get the original content without HTML decorations (e.g., for editing), use `$comment->getValue('content')` on the `commentElement`. This method retrieves the raw storage value from the underlying `dataChunk`.
- **Translations**:
    - The legacy multilingual model duplicates rows per language, but comments use the new column-based model.
    - `content` stores the original comment text.
    - `text_en`, `text_ru`, and `text_es` store AI-generated translations for English, Russian, and Spanish.
    - `is_translated` marks whether all translation columns were filled.
    - **Exception handling in translation pipeline**:
        - `CommentTranslationAiService` throws `JsonException` (unparseable response) or `UnexpectedValueException` (response is valid JSON but missing required fields). Both are retried up to `MAX_ATTEMPTS` times.
        - `CommentTranslationService::translateNextBatch()` catches only `JsonException | UnexpectedValueException` per comment — these are expected AI response failures and must not stop the batch. Any other `Throwable` (DB error, network error, etc.) propagates up.
        - `Crontab::translateComments()` catches the broad `Throwable`, logs it via Monolog (`logger->error`) and the cron log, then returns — so one broken batch does not abort the whole cron run.
    - `CommentsDbal::saveTranslation()` writes the columns directly, past the element, so `CommentTranslationService` calls `structureManager::clearElementCache()` for every translated comment (the cached `<id>:e` element would keep the empty translations) and clears `LatestCommentsCache` once per batch that translated anything. It runs on `adminStructureManager`, like `Crontab`.
- **Caching**:
    - A comment is cached as a structureManager element (`<id>:e`). `persistElementData()` and `deleteElementData()` clear it together with the parent's cache.
    - `LatestCommentsCache` holds the latest-comments widget list (`CommentsService::LATEST_COMMENTS_LIMIT` items) for 5 minutes under `latest_comments_<iso6393>`; only public language codes are cached. Other limits bypass it.
    - The list is shared by all visitors, so it is built with `CommentsTransformer::transformToReadOnlyDto()`: `canEdit`/`canDelete` are always `false` and no privileges are checked.
    - `CommentsService::clearCommentsCache()` clears it in every language. It is called on add, update and delete (service and legacy `comment` actions) and by the translation batch.
- **Comment count**: `ZxArtItem::recalculateComments()` stores `CommentsDbal::countThread()` in `commentsAmount` — every comment reachable from the work through `commentTarget` links, replies included. `CommentsService::addComment()`/`deleteComment()` and the legacy `comment` actions call it on the initial target (the work, also for replies).

## Technical Structure
- **Linking**:
    - All comments for an entity are linked via `commentTarget` links.
    - Parent-child relationships in a tree are represented by the same `commentTarget` links (for root entities) and additionally by `structure` links for nested comments.
- **Timestamps**:
    - `dateCreated` and `dateModified` properties contain formatted date strings.
    - For time calculations, use `getCreatedTimestamp()` and `getModifiedTimestamp()` which return UTC Unix timestamps.
- **Permissions**:
    - Upon creation, the author is automatically granted `delete`, `publicReceive` (save), and `publicForm` (edit form) privileges for that specific comment.
    - Delete permission depends on who is deleting:
        - **Own comment** (current user == comment author): deletion is allowed only within the time window (`EDIT_LIMIT`). After that, `canDelete = false`.
        - **Someone else's comment** (current user != comment author): if the user has the `delete` privilege (e.g. a moderator/admin), deletion is always allowed regardless of the time window.

## Angular Integration
- Comments are rendered with `<app-comments-list element-id="..."></app-comments-list>` in legacy detail templates.
- The Angular comments component requests data through `CommentsService` against `/comments-data/` (`ZxArt\Controllers\CommentsData`); legacy templates do not include `component.comments.tpl` for the same comments list.
- The latest-comments widget stays subscribed to the interface language and reloads its server-localized content after every language switch.
- The all-comments list is a standalone SPA route `/comments` (`pages/comments`), with the page number in the router query param.
- The comment card shows "Translate again" when `canRetranslate`; the button is disabled while the request runs, the new translation replaces the shown one, and a failure is reported under the card.
- When `handled` is not `null`, the card has a checkbox for it; a handled comment carries a chip. A failure puts the checkbox back and is reported under the card.
- REST responses expose `translated` for the requested `lang` query parameter. Angular displays `translated` when it is non-empty and falls back to `content`.
- Links from latest comments and comment cards that name their target are router links built by `commentLink()` (`features/comments/utils/`): pages that keep comments on an in-page tab get that tab segment (`discussion` for productions, authors and groups, `activity` for parties), and every link carries the `comment{id}` fragment of the comment's anchor. Each rendered comment owns that anchor, including nested replies.
