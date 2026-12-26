# 0019: One look for reports, documents and emails

2026-12-26. **Accepted**: the owner asked for the company's logo and one design on everything the application writes.

- **PDF.** `@platform/documents` draws the page: logo and name on top, facts in a box, tables whose head is repeated, photos two in a row, and a footer. A module only says what goes in. The footer is written with no bottom margin, because text below the margin makes PDFKit add a page.
- **Email.** A module gives the parts of a message (`Letter` in `@platform/contracts`) and `@platform/mailer` gives them the frame the notices have. The plain words are made from the same parts. A message with words only gets the frame too; one with a layout of its own, such as a notice, keeps it. The logo goes inside the frame, on the left, next to the name; in a notice, where its template says `{{organization}}`, and nowhere when it does not say it.
- **Word.** The vulnerability records carry the logo and the same colours.
- **Printed pages.** The web shell puts the company on top of whatever is printed.
- **The company** (name, time zone, logo) is read in one place, `readCompany` in `@platform/core`. Times in reports are those of the company, not of the server. Only a PNG or JPEG logo can be shown in a document or an email.
- **No sensor is not a problem.** A PDU or UPS for which LibreNMS has no sensor is listed apart from those that need attention.
- A report already made keeps the file it was sent with.
