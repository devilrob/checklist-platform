# 0018: Organizations and permissions by group

2026-12-17. **Proposed**: waiting for the owner's decision. Nothing is implemented.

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

## Not decided here

- Scoping a permission to a site (`site_id` exists in the schema).
- A user belonging to several organizations.
- A platform operator who manages organizations without belonging to one.

## Consequences

Every module keeps declaring permissions as it does today, so ports do not change shape. The port process
(`docs/process/PORTING.md`) asks, per V7 function, which permission guards it. The admin screens for groups and modules are part
of the platform ledger.
