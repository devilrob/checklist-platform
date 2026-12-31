# Changelog

What changed in each release, written for the people who install it. The section of the version being published is the text
shown before updating.

## 8.0.0-rc.40

- **This application can be the inventory by itself.** With Settings, Source of the list, on "Only from the devices registered here", it takes the whole place of Location Logic, which is then on no screen but that choice. Every device that a system reports and is not registered here is missing from this inventory, whatever its kind, and may ask for a note before the monthly report. Bring the devices of Location Logic first: the steps are in that same place, and it can be turned back.
- **No device twice.** Adding or importing one says when it may already be there, by its serial number, its Tag Ref or a name that looks alike. The ones already repeated are listed to be joined or kept apart: a person decides.
- **Delete a registered device.** It asks for a note and goes to the trash, from where it can be recovered; what was done stays written. If a system still reports it, the device says so. A Tag Ref in the trash stays taken, and a name can be used again.
- **To go back to an older version**, restore the copy made before updating.

## 8.0.0-rc.39

- **Arrange the application to your taste.** The menu on the left folds to its icons, the edges between two areas are dragged to where you like, and Arrange changes the order of the boxes of a screen. It is kept for each person in their browser.
- **One list in Devices.** A device registered here appears once, marked "Registered here", with what the systems say of it, and is no longer asked to be in Location Logic. It also counts in the notes and the monthly report, so it may ask for a note before the report can be downloaded.
- **Data of ManageEngine and Intune.** What is missing is asked for every 15 minutes, no longer only the next morning, and the device says why when a system does not give it. Not yet tried against a real ManageEngine.
- A device is asked for an address only when its template has one, and shows the picture of its template.

## 8.0.0-rc.38

- **Home says when there is a new version**, with a button to see what it brings and install it.
- **Registered devices by kind.** The kinds are beside the list, by family and with how many there are of each. The list also shows the model and the serial number, and finds a device by the ones a system gives.
- **Less scrolling.** The device, the form to add devices and the templates use the whole width of the screen, and Save is always in sight.
- **ManageEngine fills in model, processor, memory and disk by itself** when the template says that it gives them. The box to turn it on is gone, also for Intune. A device just added is asked about at once, and if something does not come the device says why. Not yet tried against a real ManageEngine server.

## 8.0.0-rc.37

- **Inventory: your own devices.** Add them one by one, pasted from a list or from Excel, with a template for each kind that says what data it has and in which systems it must be. Each device keeps its history, its documents, what is connected to it and where its credentials are kept (never the password). Nothing changes on updating: an administrator turns it on in Settings, Source of the list, and can turn it off. From then on, a registered device does not have to be in Location Logic.
- **States and required data.** Each company names its states and says which ask for a document, and marks in each template the data that a new device cannot go without. Bring the devices of Location Logic first, and then mark what is required.
- **Recovery of critical servers.** Those of category 1, 2 or 3 say their RTO and RPO and what they depend on. The application says when the times cannot be kept and which devices stop if one fails.
- **Compliance.** Alerts for warranties about to end and for the review of the register, how long devices out of service are kept, and erasing a person.
- **Processor, memory and disk** can be read from ManageEngine and Intune. Off until an administrator ticks it. Not yet tried against real servers: press Test first.
- **Inventory connections.** Saving one now shows that it was saved.

## 8.0.0-rc.36

- **Checklist templates.** A long link no longer runs over the panel beside it: the line says only the site it goes to, and the whole address is in its field. In every screen, long words now break inside their box.
- **Checklist report.** The PDF and the email say only the name of the checklist, without its version number. Reports already made do not change.

## 8.0.0-rc.35

In IT notifications the logo and the name of the company go only where the template says `{{organization}}`. Taken out, they no longer come back alone above the notice.

A template that never says it now goes without the logo: open it, press **Company logo and name** where you want it, and save.

## 8.0.0-rc.34

The logo goes inside the emails, on the left, next to the name of the company.

- **IT notifications.** `{{organization}}` in a template puts the logo and the name. Said again further down, or in the subject, it is only the name. A template that never says it gets them on top.
- **Templates brought from V7** get their logo back where they had it. One saved again with rc.33 needs `{{organization}}` written in that place.
- **The other emails** (checklist, inspections, inventory, printer PINs) have the same head.

Starting templates nobody changed take the new head by themselves; any other stays as it is.

## 8.0.0-rc.33

The templates of IT notifications, looked at one by one.

- **Logo.** The preview shows the company's logo, as the email carries it. Templates brought from V7 no longer leave a broken picture.
- **Updates.** What is new goes first, in green once it is over. Before, it was at the end.
- **Nothing empty.** Data that was not typed no longer leaves its title or an empty box.
- **Data loss alert.** It says what the sender has to do.
- **Template editor.** It also shows how an update will look, and a button puts the design of the application in an older template.
- **Times** read like those of the reports.

Careful: the data loss alert names a person, so it no longer goes to the usual recipients. Whoever sends it writes who receives it.
Starting templates nobody changed take the new design by themselves; any other stays as it is.

## 8.0.0-rc.32

Every report, document and email has the company's logo and the same design.

- **PDF reports.** The checklist and the closet inspection carry the logo, show the readings in a table and the photos two in a row, and no longer have blank pages. Their times are those of the company's time zone.
- **Emails.** All of them share one frame, with the logo on top. IT notices keep their own template.
- **Vulnerability records in Word** carry the logo too.
- **Printing a page**, such as an article, puts the company on top. From the dark theme the text came out almost white: paper now always has the light theme.
- **PDU and UPS without a sensor** in LibreNMS are listed apart from the problems, with what to check.
- **Checklist counts.** Points the application reads by itself were counted as not answered. They now count as what was read.
- **Several companies.** The menu and the Company page show the pictures of the company of whoever is signed in, not those of the first one.

Careful: reports already made keep the PDF they were sent with. The new design is seen from the next one.

## 8.0.0-rc.31

One square icon is enough for the light and the dark theme.

- **Company.** There are three pictures again: a logo for light backgrounds, one for dark ones and one square icon. In the dark theme a dark symbol turns white by itself, and an icon with colours is shown on white. The icon of the browser tab does the same with the colours of the browser.

Nothing has to be done after updating. If you chose a *Square icon for dark backgrounds* in 8.0.0-rc.30, it is no longer used.

## 8.0.0-rc.30

The icon of the menu can be seen in the dark theme, and Network status shows the place each device has in LibreNMS.

- **Company.** There is a square icon for dark backgrounds. Without it, the other one is shown on white in the dark theme. The icon of the browser tab follows the colours of the browser.
- **Network status.** The closet of a PDU or UPS is its *Location* in LibreNMS. Before, it was read from the name of the device and lost the letter after the number: IDF04M was shown as IDF04. The name is used only when LibreNMS has no place, or one that says nothing.
- **Closet inspections.** The readings of IDF04M are no longer taken for IDF04.

Careful: a closet in *Closet inspections* needs the same name as the *Location* in LibreNMS for its readings to be filled in. Inspections already saved do not change: if you have closets that differ only in the last letter, look at the readings of the older ones. The right places appear after the next check of the network.

## 8.0.0-rc.29

Active Directory finds people whose email is of another domain, and accounts can be deleted.

- **Active Directory.** People can sign in with *username@domain* even when their account has an email of another domain, and with any of their email addresses. Before, they were not found, whatever group they were in.
- **Try with a person** says why somebody is not found: there is no such person, two people have that email, or they are outside the part of the directory chosen in step 1.
- **Accounts and roles.** An account can be deleted, after asking. What the person did stays in the history. Nobody can delete their own account.
- **Fixed.** Disabling an account or changing its role could leave no administrator with a password of their own, to get in when Active Directory does not answer. Now one always stays.

Careful: if you delete an Active Directory account that is still in a group that can get in, it is made again when that person signs in. To keep somebody out, disable the account instead. This was tested with a simulated directory only: use *Try with a person* after updating.

## 8.0.0-rc.28

Home, Configuration and the rest of Inventory have the same look as the other modules, people can sign in with Active Directory, and the company logo is where it was missing.

- **Logos.** In *Company* there is one for light backgrounds, one for dark ones and a square icon, so none is stretched. The logo is in the emails, on the pages the notices link to and on the sign-in screen.
- **Active Directory.** Set up in *Security* in three steps: where it is, which groups may get in and what they may do, and a try with one person before turning it on. People sign in with their user name or their email.
- **Sign-in screen** redone.
- **Home** says in one line whether anything needs a look, with one figure for each module. A module that cannot be read says so.
- **Configuration.** Every screen says how things are in words and shows first what is done most.
- **Inventory, Notes.** The device opens beside the list, and saving goes on to the next one.
- **Inventory, Vulnerabilities.** What to fix, the worst first. Each finding has four steps, and only the current one asks for something.
- **Inventory, Reports, Sources and Settings.** This month's report first, the sources that need a look first, and one section for each question in the settings.
- **Checklist.** A template can be deleted. What was already sent stays in the history.
- **Fixed.** In the Inventory settings, going back to the factory values was undone by the next save. The Modules screen and some lines of the audit showed internal names.

Careful: Active Directory sign-in was tested with a simulated directory only. Before relying on it, use *Save and test* and try one person, and keep one administrator with a password of their own. If your logo is a WebP picture, choose it again in *Company* so that emails can show it. Check the time zone in *Company*: the times in notices and reports follow it.

## 8.0.0-rc.27

Knowledge Base is easier to follow, with the same look as the other modules.

- **Library.** Write what happens in one search box. The categories are buttons that say how many articles they have.
- **An article** says in a yellow box what is left to do, with the button that does it. Its details are beside the text, and an earlier version can be read before going back to it.
- **New article in three steps.** What it is about, how it is solved, and who sees it. It is drawn beside while you write it.
- **Pending.** Drafts, and the ones that are ready to be published. Who publishes also has the articles that are due for review, and those that did not help a reader.
- **Settings.** Categories, systems, templates, files with the space they take, and the trash.
- **Home** shows how many articles wait for somebody.
- **Fixed.** Saving a published article as a draft or as a template took it away from the readers without saying so: now it is a button of its own that asks first. An article could be saved without a file that was still uploading. A template replaced what was written without asking. Deleting a category did not say that the ones inside it were deleted too. Dates follow the company's clock. Review emails also reach who publishes through a group, in the company's language.
- **Fixed in Printer PINs.** After changing the HP permission set in Settings, everybody is asked to be loaded in the printers again.

Articles, files, categories and earlier versions stay as they were. What readers answered before updating does not count as pending.

Careful: if you changed the HP permission set with 8.0.0-rc.26, that change is not noticed afterwards. Choose everybody in *People* and download the file for HP once.

## 8.0.0-rc.26

Printer PINs is easier to follow, with the same look as the other modules.

- **Now.** Who the printers do not know yet, and who does not have their PIN yet, with one button for all of them. After downloading the file for HP it says what to do with it. If it was done in another way, press *It is already done*.
- **Add person in two steps.** The PIN is made on its own, and a new department can be written right there. Without a mail server the person is created all the same, and stays in *Now* to be told.
- **People.** Pressing a name opens it beside the list: the PIN, the printers, the person, their data and their history. A PIN on the screen hides after half a minute.
- **History.** Everything that was done, with search by person or by who did it, and the trash.
- **Settings.** The email is drawn while you write it, and a word in braces that means nothing is named before it is used.
- **Home** shows how many people are left to finish.
- **Fixed in every module.** The side menu keeps the module marked on its inner pages, and Escape closes the panel beside a list also after saving.

PINs, usernames, settings and the columns of the file for HP stay as they were. After a new PIN both steps are asked for again; after a change of name, address or domain, only the printers are.

Careful: after updating, *Now* and Home may show many people. Who was never emailed or never in a file made here counts as left to do. If they already use their PIN, choose them and press *It is already done*: nothing is sent.

## 8.0.0-rc.25

User provisioning is easier to follow, with the same look as the other modules.

- **Now.** Each new person whose account is not finished, what asks for a look first. Choose one and see four steps below: account, Active Directory groups, Microsoft 365 and password, each saying what to do. When you have solved something in another way, say that it is taken care of.
- **New user in three steps.** Who it is, what they should have, check and create. They can get the same as another person, the same as their role, or what you choose. Everything they will have is in one list beside, and any of it can be taken out. What you typed stays if you go to another screen, except passwords.
- **Group membership.** One box to find somebody by name. A change is confirmed beside the list, no longer at the end of the page.
- **History.** New people, group changes and all the activity in one place, with search.
- **Settings.** It starts with how the connections are. Turning real changes on asks for confirmation.
- **Home** shows how many new people are not finished.
- **Fixed.** An account whose Microsoft 365 group failed was shown as *Created*, with nothing pending. Groups that were waiting stopped without saying so when the simulation was chosen again. A field that was copied and then emptied came back. Changing section in Settings erased what had been typed. Times follow the company's clock.

The connections, the settings and the requests already made stay as they were; nothing has to be set up again. The simulation stays on or off as you had it, and groups that give power are still refused unless they were allowed.

Careful: after updating, *Now* and Home may show accounts or groups that failed in the last 30 days and nobody had noticed. Look at each one, or say that it is taken care of.

## 8.0.0-rc.24

IT notifications is easier to follow, with the same look as the other modules.

- **Now.** The first screen shows each open notice, each one that has not gone out yet and each one whose email failed, with what to do in words. Choose one and tell how it is going right below it.
- **What asks for a look.** An email that failed or was refused for some addresses, a maintenance that should have started or ended, and an outage without news for a day.
- **New notice in three steps.** What it is about, what is happening, who receives it and when. The email is drawn beside it while you write, what is missing is named, and what you typed stays if you go to another screen.
- **History beside the list.** Pressing a notice opens it next to the list.
- **Templates and Settings.** A new template starts from the default of its kind and is drawn with sample data. A wrong address is named.
- **Fixed: sending.** A scheduled notice can be stopped; before, it went out even when archived. Scheduled notices leave at their time, and quick updates right after the first notice, instead of waiting up to twenty minutes.
- **Fixed: what the screens say.** A message whose email failed is no longer shown as *Sent*. The public page no longer says that it is not available when the connection fails for a moment or many people open it from one office. Times follow the company's clock.

Notices, templates, recipients and settings stay as they were; nothing has to be set up again. The emails themselves are still in English.

Careful: a scheduled notice that was archived before this update can still go out at its time. To stop it, restore it from *History* and archive it again.

## 8.0.0-rc.23

Network status is easier to follow, with the same look as Inventory, Checklist and Closet inspections.

- **Now.** One list of what needs a look, switches and power together, the worst first: what is wrong in words, where, and since when. If nothing is wrong, it says so.
- **A device beside the list.** What is wrong, what to do, its readings with the limit they went past, and its page in LibreNMS. An administrator can stop watching a switch or firewall there.
- **Closets.** The temperature, humidity and battery of each closet, the worst first.
- **Devices.** How each one is, with quick buttons: problems, switches, firewalls, power, not watched.
- **History.** The last 30 days instead of 7. Pressing a day shows what had problems, from when to when.
- **Settings.** Saving the connection tries it at once and says how many devices LibreNMS lists, or why it could not connect.
- **Fixed.** A check older than 45 minutes is no longer shown as how things are now, on any screen or on Home. Days follow the company's time zone. A PDU or UPS that gives no reading is no longer counted as fine.

The connection, the rules and the checks already made stay as they were; nothing has to be set up again. LibreNMS is still only read.

Careful: Home may say *Old check* after updating until the first check runs, within 15 minutes. If it stays, look at the background worker in *System status*.

## 8.0.0-rc.22

Closet inspections are easier to follow, with the same look as Inventory and Checklist.

- **Today.** The first screen shows the closets that are due, with how each one stands, and opens the first. Any other closet is in one list that says how long it has waited. If somebody inspected it today, it says who before offering another one.
- **Inspecting.** The points are on the left, with what the PDU and UPS read above them; three steps on the right: answer, photos, send. *Use the readings* fills in the points that a reading answers.
- **History beside the list.** Pressing a date opens that inspection next to the list (over the whole screen on a phone), and each row says what was answered.
- **Calendar** (before, *Overdue*). The month, the closets that have waited longest and the ones that come next.
- **Closets and Points** (*Points* was *Inspection fields*). Closets are added one after another without reopening the form.
- **Fixed.** Changing closet no longer loses the last answers, a draft no longer comes back after sending, and temperatures follow the chosen unit.

Closets, points, history and settings stay as they were; nothing has to be set up again. Inspections sent before this version show the reading of each point without its unit, because what kind of reading it was had not been kept.

## 8.0.0-rc.21

*Daily checklist* is now called *Checklist*, because it can be daily, on some days or only when needed, and it is easier to follow.

- **Today.** The first screen has one button per checklist with how it stands: late, started, to do, sent or not due today. The most urgent one is already open. If somebody sent it today, it says so before offering to fill it in again.
- **Filling it in.** The points are on the left, with *OK*, *Failed* and *Not applicable*; three steps on the right: answer, add evidence, send.
- **History beside the list.** Pressing a date opens that checklist next to the list (over the whole screen on a phone). Archiving moved to *Settings*.
- **Calendar.** Checklists side by side; pressing a day that was sent shows what was sent.
- **Templates on one screen.** Enter writes the next point, and the days are buttons: every day, Monday to Friday, chosen days, only when needed.
- **Sending with something missing** now takes the person to that point. It did not before, in Checklist or in closet inspections.

Checklists, history and settings stay as they were; nothing has to be set up again.

## 8.0.0-rc.20

Inventory is easier to follow, and only this month's Greenbone scans count. Before updating, read the notes under *Careful*.

- **Three steps.** *Devices* opens with what the month asks for: the data, the notes, the report. The one to do now is marked, with its button.
- **The device beside the list.** Pressing a device opens it next to the list (over the whole screen on a phone): what is wrong, what to do, and a box to write the note. Before, it was at the end of the page.
- **Icons and counts by kind.** Laptops, workstations, servers, points of sale, network, printers and unknown. The list opens on the devices that need something; *All* shows the rest.
- **Sources and Reports have their own tabs.** Uploads and *Sync all* moved to *Sources*; generating and downloading reports moved to *Reports*.
- **Greenbone scans of this month.** Findings, coverage, analysis, the Home tile and the monthly report count only the scans that ended in the current month, in the company's time zone. Scans of other months are kept and listed as not counted. *Sources* shows the last scan, how many tasks were scanned this month and any reading error.
- **Footer.** Centred on every screen, with the year, the company and the version.
- **Read-only accounts** open Checklist and Inspections on the history instead of a notice that they cannot send.

Careful: nothing stored changes, but the vulnerability numbers may drop after updating, and they start empty each month and fill as scans end. A monthly report sent on day 1 has no scans of that month yet.

## 8.0.0-rc.19

Two Knowledge Base fixes. Update if you installed rc.17 or rc.18.

- **File library for writers.** People who write articles but do not administer the Knowledge Base saw the *Lists, files and trash* tab and got *No access* when opening it. It opens again with their files; categories, systems and trash stay for administrators.
- **Article excerpts.** The list no longer drops `>` and `-` from inside the text (*Wi-Fi* showed as *Wi Fi*).

Careful: nothing changes in data.

## 8.0.0-rc.18

Activity and Audit read in Spanish.

- **Audit and recent activity.** Each action is written as words in the language chosen: in Spanish, for example, *Inventario: ajustes guardados* or *Alta de usuarios: cambio en Microsoft 365 aplicado*. Before, the words were in English in both languages. Point at an action to see its code; the Audit filter by action still takes the code.
- A few less common actions are still translated word by word and may read roughly.

Careful: nothing changes in data.

## 8.0.0-rc.17

Easier to find your way: first steps, a Help section, clearer screens and screens that fit a phone.

- **First steps.** A new installation lists on Home what is left to set up (mail, backups, two-step verification, and each module's own first step), with a button for each. The card goes away when all is done.
- **Help.** A *Help* entry in the menu explains how the whole application works and how each module works, in English and Spanish, with a search. Every screen has a *How does this work?* link to its topic. Only what the account may use is listed.
- **Settings in sections.** Inventory settings (rules, monthly report, vulnerabilities, systems, factory values) and User provisioning settings are a list of sections beside the form with one Save bar. The seven Inventory systems are chosen from a list instead of stacked.
- **Empty screens offer the first step.** Checklist, Inspections, Network status, Printer PINs, Notices and User provisioning show a button to start instead of an empty table. Notices and User provisioning say what blocks them, with a link to Settings.
- **Shorter forms.** New notice and New user ask for what is required first and keep the rest under *More details*; filters fold away; tabs of Printer PINs and Knowledge Base group daily work apart from settings.
- **Clearer names.** *Compliance* is now *Calendar* (Checklist) and *Overdue* (Inspections); *Fields* is *Inspection fields*; *Memberships* is *Group membership*. Modules and activity in System status and Audit read as words (activity words are in English in both languages).
- **Phone.** On a narrow screen every table turns into cards, so no column is cut off.
- **Access.** A page the account is not allowed to use shows *No access* instead of a form the server would refuse; errors for a missing permission say so.
- **Inventory.** The report and CSV downloads are buttons.

Careful: nothing changes in data. Dates in filters still follow the browser's format.

## 8.0.0-rc.16

A new look and a Sync all button in Inventory.

- **Sync all.** Inventory has a *Sync all* button that reads every source that is switched on at once.
- **Inventory screen.** It opens with a verdict (how many sources are up to date, with an error or not loaded), then the devices, then one card per source with its state, when it was read, *Read now* and *Upload*, then the reports. *Generate report* and *Generate and send* are at the top.
- **Same layout everywhere.** Each screen has its title with its buttons on the right; sub-pages are real tabs with the current one marked (Inventory, Checklist, Inspections, Notices, User provisioning). States are shown as labels in words.
- **Menu.** Each entry has its own icon. Language, light or dark and sign out moved into the account menu at the bottom.
- **System status** has *Summary* and *Updates and system* tabs with a verdict on top. Security, Modules, Accounts and Backups use two columns; Company and Mail forms are narrower.

## 8.0.0-rc.15

Inventory: asking for a report now reads the systems first.

- Generating the monthly report (or sending it) reads every source that is switched on, then builds the workbook. Before, it used whatever was read last (the daily 6:00 read or *Read now*), so the report could miss devices.
- A system that does not answer keeps its earlier data, shows why on its card, and does not stop the report.

## 8.0.0-rc.14

The platform part of version 7 is now in version 8: accounts, security, updates, alerts and the status screen. Before updating, read the notes under *Careful*.

- **Groups and permissions.** People belong to groups; each group holds the permissions of what it may do. The three system groups (administrator, operator, viewer) keep what the old roles had. A group can be linked to a directory group.
- **Sign-in.** Two-step verification (authenticator app), required of everyone if the company chooses; strong passwords; limits on failed attempts. Sign in with the company directory (LDAPS or StartTLS): turned **off** until set up under *Security*. The server warns when a connection to the directory or the mail server is not encrypted. The company's inactivity limit (5 minutes to 8 hours) is set under *Security* and warns before it closes the session.
- **Sessions and audit.** A list of open sessions with the option to close one or all. The audit trail records denied requests and can be filtered by action, person and dates. It keeps only a hashed network origin, never the address.
- **Backups.** Scheduled backups with a copy folder, a list, and records retention. Restore from the screen.
- **Updates.** The *System status* screen shows the update history, compares versions, and can roll back, restore a backup or restart. After an update the old versions and backups beyond `KEEP_COPIES` (5 by default, 2 to 100) are removed; the version running and the one you can return to are never touched. If the application was ready before updating, the new version must be ready too (database and worker) or it goes back by itself; when it fails to start, the report shows the last lines of the service logs. A package that carries data or settings is refused.
- **Alerts and status.** Alerts for backups, the mail server, the worker and failed sign-in bursts, with an optional email summary. The status screen lists the recent server errors and the slow requests (kept only until the server restarts) and the recent activity.
- **Mail.** One attachment limit (25 MB) applied before sending; the sender is aligned with the mail account (the wanted address goes in Reply-To). The mail test shows the time it took and the error code.
- **Look.** Company logo, version in the footer, one set of icons in the menu, toasts, and a phone check at 390 px.
- Rate limits per kind of request.
- Administrator recovery from the server: `platform recover-admin <email>`.

**Careful**
- The first start after updating adds new tables and columns (nothing is removed or renamed), so going back to the previous version keeps working.
- Directory sign-in, two-step verification, the mail and every connection are off or empty until set up; nothing is contacted by itself.
- The import from version 7 is not part of this release (Inventory and accounts are not imported).

## 8.0.0-rc.13

Inventory can read Active Directory by itself. It is **off** until you switch it on.

- Under *Inventory settings*, "Read Active Directory automatically": the enabled computers are read every day at 6:00 and when you press "Read now". It only reads.
- Server, search base and account are optional; leaving them empty uses the account the service runs as. The server needs the ActiveDirectory PowerShell module.
- If a read fails or finds nothing, the earlier data stays in use and the reason is shown. Uploading a file still works.

The other systems are still uploaded as files.

## 8.0.0-rc.12

Inventory: notes about what a device is missing, and approved exceptions.

- A new *Notes* page under Inventory. A note belongs to a device and its set of gaps; several devices can be written at once, and earlier versions are kept.
- Operators write notes. Only an administrator turns one into an approved exception.
- Notes and approved exceptions appear in the Excel report.
- **The Excel report cannot be downloaded while a required note is missing**, as version 7 does by default. To turn this off, or to choose which gaps need a note, see *Inventory settings* under "Notes and exceptions".

Not there yet: notes kept in version 7 are not brought over, and nothing is fetched automatically from the systems.

## 8.0.0-rc.11

Inventory joins, classifies and reports devices more like version 7.

- Names that differ only in spaces are the same device; Linux, ESXi and appliances are expected in Active Directory only as appliances; Intune is expected only of Windows 10 and 11, and only once an Intune export is loaded.
- A Sophos record with a look-alike name is suggested, never joined.
- A Location Logic report with both kinds is split: computers are devices, network equipment has its own list.
- The Excel report follows version 7: devices, network equipment, summary and action lists. It can also be downloaded from the inventory page. *Inventory settings* can leave the action lists out or add a Debug sheet.

Not there yet: notes per device and approved exceptions. Compare the report with version 7 using the same files before relying on it.

## 8.0.0-rc.10

User provisioning now does what version 7 did. It starts in **simulation**: nothing is changed until you switch it on under *User provisioning > Settings*.

- Copying a person brings their folder (OU), description and mail domains. Groups that people in the same role already have are suggested, and the screen says why.
- Microsoft 365 groups, distribution lists and shared mailboxes can be read and, with their switches on, given to the new account.
- Privileged groups can be given after a confirmation with your password. Changes in Active Directory use your own AD administrator account, asked for when needed.
- Membership review shows more about a person before you change anything.
- New *Activity* and *Health* screens for administrators; *Health* can try the connections.
- Changes to memberships have their own switches (Active Directory and Microsoft 365), off by default.

Not tried against a real Active Directory, Microsoft 365 or Exchange. Try it first with a test account.

## 8.0.0-rc.9

- Same as 8.0.0-rc.7 (Check now button, 5-minute release check, visible check failures). Version 8.0.0-rc.8 was a trial that does not start on purpose: skip it.

## 8.0.0-rc.7

- The Updates card has a **Check now** button, and a new release shows up within 5 minutes without restarting the service (it used to take 6 hours).
- If GitHub cannot be reached or refuses the token, the card now says so instead of claiming this is the latest version.

## 8.0.0-rc.6

- Version used to try the update button: no functional change.

## 8.0.0-rc.5

- Fixed: the self-signed certificate could not be made on some machines ("Cannot find drive. A drive with the name 'Cert' does not exist"). It is now made with .NET directly and no longer touches the machine's certificate store.
- A setup that stopped after unpacking (the application never started) can now be started over: it offers to delete what it left, including its PostgreSQL service.
- The installer and update scripts use only Windows PowerShell's own modules, whatever console started them.

## 8.0.0-rc.4

- Fixed: the installer failed to unpack the release in Windows PowerShell 5.1 ("Cannot find an overload for ExtractToDirectory").

## 8.0.0-rc.3

- The installer now shows every question (they were being erased on screen), asks for the install folder, and checks the update token against GitHub as soon as it is typed.
- A setup that stopped halfway offers to clean up its PostgreSQL files instead of refusing to start again.
- Fixed: the bundled PostgreSQL could not be set up when the installer was started from another user's folder ("The current directory is invalid").

## 8.0.0-rc.2

- Administrators can update from the application: System status shows what the new version brings and an *Update now* button. A new service, `platform-updater`, installs it.

## 8.0.0-rc.1

First release candidate of Checklist V8.

- Knowledge Base, Printer PIN, Network status, Daily checklist, Closet inspections, IT service notifications, User provisioning
  and Inventory with vulnerabilities, on one platform.
- One guided installation (`Install.cmd`) that also installs PostgreSQL.
- Updates from a private GitHub release: `Update.cmd` on the server.
- Importers from V7 for seven modules; Inventory has none yet.
