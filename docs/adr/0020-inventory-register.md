# 0020: The inventory keeps its own devices

2026-12-29. **Accepted** by the owner, who approved the prototype. The plan by parts, and how far it is, is in
[`modules/inventory/README.md`](../../modules/inventory/README.md). Changes part of [0012](0012-inventory-sources.md).

- **A device is a row**, created here by hand, from Excel or from one last read of Location Logic. The systems confirm it and fill in its technical
  data; they no longer decide which devices exist.
- **Location Logic is not expected of any device.** It stays readable until its devices are here, and goes in a later release.
- **Templates** say, for each kind of device, the systems it must be in, the data it carries and who gives it. They replace the matrix of
  expectations and start from what each company has saved.
- **History is only added to.** It names people by id, so a person can be erased and the history stands.
- **No passwords.** A device keeps links to the company's password manager.
- **One list.** What is registered here and what the systems know are joined, each device once, from the first one registered (owner, 2026-12-30;
  it first waited for the switch). An administrator can then leave only the register, without Location Logic, and go back.
- **A device may have other names** (owner, 2026-12-31). The same serial number, the same Tag Ref or almost the same name make the application ask, never
  join. When a person says that it is the same, the other name is kept with the device and what any system says under it is the device's. Two registrations of
  one device become one: the papers, the history and the notes pass to the one that stays, and what the other said is written in the history.
- **Location Logic is not read by itself while the list is the register.** Its connection stays, to go back or to bring its devices.
- **Deleting is a mark, not a deletion** (owner, 2026-12-31). The row stays with who, when and why, so that the history, the documents and the connections come back whole.
  An older version installed over this one would show the deleted devices again, because it does not know the mark: going back is restoring the copy made before updating.
- **The Tag Ref is unique, the trash included; the name is not** (owner, 2026-12-31). Several devices may have one name while only one is in service. `key` stays unique: the
  one in service has the name whole, and the others have it with their id after a space, which no system can write.
- **With the register as the source, this application is one more system**, in the place of Location Logic: what the others know and is not registered here is a gap, whatever its kind. Location Logic is then on no screen but the choice of the source.
