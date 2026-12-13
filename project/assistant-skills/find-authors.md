---
name: find-authors
description: Finding which existing author a name from a source means. Load it before crediting, adding or changing any person.
---

- Search the person with `search_authors` by name. Aliases are found too.
- Search every name the source gives, and every way of writing it: a nickname, a real name with the words swapped (Ivan Petrov, Petrov Ivan) and transliterated (Иван Петров, Ivan Petrov). A nickname given beside the real name is searched too.
- A name that does not say what it is (a nickname, an abbreviation): search it among the authors and among the groups alike (`search_groups`). A group may be credited under a name that looks like a person's, and the other way round.
- Several authors with this name: choose the most similar one. Check:
  - same real name, country or city (they are in the search results);
  - member of the group from the source: `search_authors` with `name` and `groupIds`;
  - worked with another author of this production: `search_authors` with `name` and `coAuthorId`;
  - worked on productions of this group: `search_authors` with `name` and `prods.groupIds`.
- Equal names are not the same person. Never take an author for the one the source means because the names match: the source or their works must say so.
- Write in the plan why you chose this author.
- Nothing matches, but there are authors with this name: ask the user. Do not guess.
- Nobody with this name: the person is new.
- Name of a group: it is a group, not an author. Search it with `search_groups`.
