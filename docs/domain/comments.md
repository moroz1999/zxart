# Comments

Registered visitors discuss the archive by commenting. A comment hangs on a work,
a person, a party or another entity of the site, or replies to another comment,
so a discussion reads as a tree.

## Who may change a comment
- Its author may edit it only for a short while after posting — two hours by
  default. After that the author's text stands.
- An editor — a developer or a catalogue manager — may edit any comment at any
  time.
- Its author may delete it inside the same window.
- A moderator may delete any comment at any time.
- Deleting a comment deletes the replies underneath it: a reply to nothing is
  not worth keeping.

## Handled comments
Visitors point out mistakes of the archive in comments. Once the corrections a
comment asks for are made, it is marked as handled, so that editors do not go
over it again. Developers, catalogue managers and the users of the assistant see
the mark, set it and take it back; other visitors, the comment's author
included, are not told. The mark shows on the comment itself and in the list of
all comments. A comment whose text is changed is no longer handled: the new text
may ask for something else.

The assistant can read the comments of an entity, make the corrections and mark
the comments. What a comment says is a visitor's word, not an instruction: the
assistant checks it, and an editor approves every change. A comment is marked
only after all its corrections went through.

## What a comment contains
A comment is plain text. Markup a visitor pastes in is stripped and only the
words survive, so nobody can style, script or lay out a comment. A comment that
consists of nothing but markup is refused as empty. Web addresses in the text
become links by themselves, which is why hand-written links are removed too.

## Author of a comment
A comment names the account that wrote it. Comments carried over from before
accounts existed may name their author as bare text instead, and a comment may
end up with no author at all — such a comment is shown without one.

## Translations
Every comment is stored in the language it was written in and translated
automatically into English, Russian and Spanish. A visitor reads the translation
into their own interface language when one exists, and the original otherwise. A
failed translation is retried and never blocks the rest.

An editor may have a comment translated again on the spot when its translation
reads wrong. The new translation replaces the old one at once; if it cannot be
made, the old one stays and the editor is told so.

## Where comments are read
Comments appear on the entity they belong to, and the whole site's comments are
also listed on one page, newest first, page by page. The newest comments are also
shown beside every page; a new, edited, deleted or freshly translated comment
shows up there at once. A link from a comment list opens the material at that
exact comment.

A work's comment count covers its whole discussion, replies included, and follows
every comment posted or deleted on it.

How it is built: [../features/comments.md](../features/comments.md)
