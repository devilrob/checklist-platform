# 0018: Organizations and permissions by group

2026-12-17. **Accepted** by the owner, who delegated the open questions to the recommendations below. Nothing is implemented yet.

## Why

V8 must be usable by several companies, not built around one. Today every business table has `org_id`, but a user has one fixed
role (`admin`, `operator` or `viewer`), the company's settings and branding are not a first-class idea, and a module cannot be
given to some users and not to others. The owner wants module permissions by groups of users.

## Decision

**Organizations.** An organization is a company with its own users, groups, settings, branding (name, logo, texts), enabled
modules and data. No code, default, test or document holds one company's name, domain or prefix. The server stays
single-organization by default; creating a second organization is switched on by a platform setting. A user belongs to one
organization.

**Permissions.** A permission is a string `<module>.<action>` (for example `inventory.manage`). Each module declares its
permissions in its manifest; the platform keeps the catalog and refuses to grant one that does not exist. Platform
permissions (`org.manage`, `groups.manage`, `audit.read`, `settings.manage`) are declared by the core.

**Groups.** A group belongs to an organization and holds a set of permissions; users are members of any number of groups.
A user's permissions are the **union** of their groups' permissions. There are no deny rules: they are hard to audit and
to explain. Three system groups replace today's roles with the same sets: Administrators, Operators, Viewers. Their
permissions can be edited; they cannot be deleted. `users.role` stays for one release and is then removed (add before remove,
AGENTS.md).

**Modules.** An organization enables a module (`org_modules`). A module is visible and reachable by a user only if it is
enabled for the organization **and** the user holds at least one of its permissions. The server enforces it in the
`@Permission` guard; hiding a menu entry is only a courtesy.

**Safety.** The last member holding `groups.manage` cannot be removed or lose it. Every change to groups, members, permissions
and enabled modules is audited with `requestId`.

**Directory groups (second step).** A group can be linked to a directory group (`group_external_links`: provider and id);
membership is refreshed at sign-in and by a job. Not part of the first implementation.

**Isolation.** Every controller test runs with two organizations and proves that one never reads or writes the other's data.

## Tables (first implementation)

`groups(org_id, id, name, system)`, `group_members(group_id, user_id)`, `group_permissions(group_id, permission)`,
`org_modules(org_id, module_id, enabled)`. Effective permissions are computed per request from the session and cached until a
membership or a grant changes.

## Decided on the open questions

- **One organization per user** for now. A person who works for two companies has two accounts. Revisit only if a real case appears; changing it later is an addition, not a rewrite.
- **Permissions are not scoped to a site yet.** `site_id` stays in the schema; scoping is a later ADR when a module needs it.
- **A platform operator** (manages organizations without belonging to one) is a separate, later piece, needed only when a second organization is created. Until then the first administrator of the organization is enough.
- **Directory groups** are the second step, after groups and enabled modules work (as written above).

## Built so far

Groups, members and permissions (`groups`, `group_members`, `group_permissions`), the three system groups seeded from the
roles, the permission catalog, effective permissions as the union of the user's groups (read on every request, so a change
applies at once; an account in no group keeps its role's permissions), the screen under Configuration, and the "last manager"
rule. A permission added in a later release goes once to the system groups of the roles that have it (`platform.permissions.seeded`
remembers what was given), and one an administrator took away is not given back. Enabled modules keep using the existing module
switch. A platform operator and caching of effective permissions are still to do.

**Directory groups (2026-12-25).** `directory_links` ties any number of Active Directory groups to a group here; they are chosen in
Security, step 2 of Active Directory, and the permissions follow at each sign-in. The person is looked up first with the lookup
account, by username, `DOMAIN\\user`, sign-in name or email, and only then is their password tried with the address found; groups
inside groups count. An email may be any of the person's addresses, and `username@domain` works for everybody of that domain, as in
Windows. When nobody is found, the try says why: no such person, two with that email, or one outside the part it looks in. A refusal says whose problem it is (no group chosen, not in a group, a local account with that email, the
certificate, the lookup account) only after the right password, and the reason goes to the audit. One administrator always keeps
a password of their own, whether the change is a deletion, a new role or a move. Tried only against a small LDAP server inside the tests, never a real controller.

**Branding (2026-12-25).** `organization_images` holds a logo for light backgrounds, one for dark ones and a square icon, whose version for the
dark theme the browser makes: a dark symbol turns white, and any other picture goes on white. The
browser turns what is chosen into PNG before sending it. `organizations.logo` and `groups.directory_group` are no longer read and
are removed in a later release.

## Consequences

Every module keeps declaring permissions as it does today, so ports do not change shape. The port process
(`docs/process/PORTING.md`) asks, per V7 function, which permission guards it. The admin screens for groups and modules are part
of the platform ledger.
