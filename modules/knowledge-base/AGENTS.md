# Knowledge Base

Articles per organization: Problem, Solution and Notes in Markdown, managed categories (two levels)
and systems, files, earlier versions, trash, review dates and search.

- `kb.read` sees published articles and their files only. `kb.write` handles drafts and templates.
  `kb.publish` decides what readers see. `kb.admin` manages lists, trash and file deletion.
- What is published is what was read: `state` refuses another version. Readers learn nothing about drafts, neither from filters nor from counts.
- Every day and hour is the company's (`zoneOf`), not the server's or the browser's.
- Raw HTML in a text is shown as text. Files are accepted by extension and leading bytes; only images
  and PDF open in the browser.
- File content lives in the database, so one backup holds everything.
- Search needs every word, tolerates a typing mistake (`pg_trgm`) and ignores accents.
- `daily.ts`: review emails and removal of week-old files that nothing uses.
- `import.ts`: brings V7 across. It only reads the V7 folder and never overwrites an article edited here.
