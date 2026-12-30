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
