# Knowledge Base

Rules the code must keep are in `AGENTS.md`. This file is the plan of the screens.

## The way of working

An article is written once, checked by somebody, and found again by whoever has the same problem. Each screen is one of those moments.

- **Library** (`/knowledge`), for everybody. One search box first, then the categories as buttons with how many articles each has. The rest
  of the filters are folded. Every result says what it is about in one line.
- **An article** (`/knowledge/$id`). The text on the left. On the right, what can be done and what is known: whether readers see it, its labels, when it was
  last reviewed. For who writes, what is left to do is written in words, with the button that does it.
- **Pending** (`/knowledge/pending`), for who writes. Tiles: ready to be published and drafts; for who publishes, also due for review and what readers
  said did not help. The chosen tile opens its list right below.
- **New article** (`/knowledge/new`) in three steps: what it is about, how it is solved, and who sees it. It is drawn beside while it is written.
- **Settings** (`/knowledge/settings`): categories, systems, templates, files with the space they take, trash.
- Home: how many articles ask for something.

## How it is kept

- `ready_at` on an article: its writer finished it and asks for it to be published. Publishing, or keeping it as a draft, empties it.
- `voted_at` on an opinion: only the ones given after the last change of the article count as a complaint. "It is still right" empties the date of
  the ones that said no: they stay counted, but no longer ask for anything. The ones from before this existed have no date either.
- Publishing or taking away raises `version` without keeping an earlier one, because the text is the same. An editor open elsewhere then finds a conflict
  instead of undoing it.

## Faults found while reading it

- "Save draft" and "Save as template" on a published article took it away from the readers, without saying so.
- Nothing said which drafts were finished and waiting for somebody to publish them.
- "Was this useful? No" was counted and reached nobody.
- The limit of space for files could only be seen and changed through the API.
- An earlier version could be restored but not read first.
- Deleting a category also deletes the ones inside it, and nothing said so, nor how many articles used it.
- Any failure while reading an article said that it did not exist.
- Without a secure address the browser cannot copy a link, and nothing happened.
- The library of files showed the first 100 without saying that there were more.
- Days and hours followed the browser's clock, not the company's.
- Who may publish through a permission group did not get the review emails, and these were always in English.
- A template chosen after writing replaced the text without asking, and only the first 20 templates were offered.
- An article could be saved while a file was still uploading, and stayed without it.
- The line of a result showed the marks of a table, and most errors of files and lists had no words.

## Not done

- A reader says that an article did not help, not why.
- Nobody is emailed when a draft is ready: it is in Pending and on the home page.
