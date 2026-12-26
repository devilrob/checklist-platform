# IT notifications

## How the screens are arranged

Written before the change, on 2026-12-25. What was asked: a design and a way of working as clear as Inventory, Checklist, Closet
inspections and Network status, with the same look in the whole application.

- **Now** is the first tab and answers one question: is there a notice somebody is waiting to hear about? A button for each open
  notice, each one that has not gone out yet and each one whose email failed. The chosen one is worked on right below: how it is
  now, what to tell people, and what was said before. Beside it, its public page, its emails and its data.
- **What asks for a look is said in words**: the email failed and what to do, a maintenance that should have started or ended, an
  outage nobody has said anything about for a day.
- **New notice** goes in three steps: what kind, what is happening, who receives it and when. The email is drawn beside it while it
  is typed. What is missing is named, and sending asks once, saying to whom. What was typed stays when going to another screen.
- **History** has every notice, with quick buttons and search. One opens beside the list to be read, and from there on a page of
  its own to work on it, the same as in Now.
- **Templates**: a new one starts from the default of its kind, never from a blank page, and is drawn beside with sample data.
- **Settings**: recipients, public address and how long notices are kept. A wrong address is named.

The buttons, filters, tabs and steps come from `packages/ui`. A module does not draw its own.

## Faults found while reading it

- A scheduled notice could not be stopped: archiving it left its email waiting, and it went out on its day.
- A scheduled notice, or an update posted seconds after the first notice, could wait up to twenty minutes for the next round.
- The public page said *not available* when the connection failed for a moment, and when more than thirty people behind one
  address had it open, because each reading counted against the limit meant for guessing links.
- A general message whose email had failed, or had not gone out yet, was shown as *Sent*.
- If the first email failed, sending it again arrived as *Re:* to a message nobody had received.
- Times were typed in the company's clock and shown in the browser's, also on the public page, without saying which.
- Line breaks typed in the details of a data loss alert were lost in the email.
- A variable added in the HTML editor went after the end of the page.
- Changing the kind of notice, or going to Settings to set the public address, erased what had been typed.

## The templates, looked at one by one

On 2026-12-26 each template was drawn with every value, with only the required ones and as an update, both the four of the
platform and the four V7 had in use. What was found and is now different:

- The preview did not show the logo, which is put in when the email leaves. It now draws the email as it is received.
- The logo stood alone above the notice. `{{organization}}` now puts the logo and the name where the template says it: the first time
  in the body with the logo, the others and the subject only the name. A template that never says it goes without them.
- V7 wrote the address of its logo in each template. Brought here it left a broken picture under the real logo. It now leaves its place to
  `{{organization}}`. Other pictures no mail program could show are taken out when a template is brought, saved and written, so notices already open are right too.
- What is new was the last thing in the email, and under the foot in the templates of V7: who opened *Resolved* read first that it
  did not work. It now goes first, in green once it is over, and the way round it is no longer given.
- A value left empty kept its title. Its row now goes; where it shares a row with others, it is a dash.
- The alert of data loss did not say what to do, and went to the usual list although it names a person. It now asks for its own
  recipients, on the screen and in the API.
- Times read as those of the reports, and a window within one day says the day once.
- Templates nobody had changed take the new design with migration `0001`. Any other can take it with a button in the editor.

## Not done

- Recipients of a notice cannot be changed after it is sent; *Send again* takes other addresses.
- The emails and their states are in English, as the templates are.
