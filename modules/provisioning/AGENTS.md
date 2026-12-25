# User provisioning

Creates a person's account in Active Directory, adds it to groups, and queues the Microsoft 365
groups that can only be added once the account reaches the cloud. Replaces V7 "Create User Hybrid"
for the create flow, and Membership Review (reading and changing existing memberships).

- Permissions: `provisioning.read` (admin, operator), `provisioning.create` (admin), `provisioning.review` (admin, operator), `provisioning.change` (admin), `provisioning.manage` (admin).
- Two modes in settings: `simulated` (default) and `live`. In simulated mode the directory is a
  `DryRunDirectory`: reads may reach the real directory (only if a server or base DN is set), writes are
  pretended and the request says so everywhere (banner, tag, status `simulated`). Never change the
  default, and never contact a real AD, Exchange or Graph from a test: `useConnections()` swaps in a fake.
- The directory comes from `connections()` (`directory.ts`); production builds `ActiveDirectory` over
  `PowerShellRunner` from `@platform/directory`. That package runs only its embedded, allow-listed
  scripts, sends data as base64 JSON on standard input (never arguments) and masks secrets in output.
- Shared mailboxes are read only and from the cache (`mailbox-sync.ts`); never call Exchange from a request.
  The read runs in the long queue (`LONG_JOB`); a failed or empty read keeps what was known.
- Exchange writes (`applyExchangeTasks`) need `exchangeWrites` on and mode `live`; they only add, run in the long
  queue, and give a new account shared mailboxes only, never a person's own.
- Real accounts are created with the operator's own AD account (`operatorSecret`): checked first, limited, and
  removed when the job ends, always. Privileged groups need the authorized list, a reason and the password again.
- Privileged groups are refused by the server (`create`), whatever the screen said: built-in names,
  `adminCount = 1`, and the company list in settings. Groups the directory cannot confirm are refused too.
- A request has a client id (idempotent), a plan version (the plan that was reviewed) and a hash. The
  username is unique among real, non-failed requests.
- The job claims a request once (`message` null to `started`); it never retries a started creation. A
  creation that started and did not finish is reported as failed with an unknown outcome by `closeStuck`.
  "Created" means the account exists; group failures make it `partial`, never `failed`.
- Passwords are never stored in a table or audit. They wait encrypted in the secret store until the
  job uses them; one made by the server is kept to be shown once (`requests/:id/password`) and purged
  after 24 hours by `tasks.ts` daily.
- Cloud groups are tasks with backoff (5 min doubling to 6 h, 12 tries). A missing account waits; a
  refusal stops. People can retry or cancel a task.
- `import.ts` brings V7's `user.create` audit rows as read-only history. It applies nothing.

- Activity and Health (`health-api.ts`, admin only) read what the application holds. `GET health` contacts nothing;
  trying connections is a POST, and the Exchange check (`health.ts`) is a long job that only reads.

- What asks for a look is decided in one place, `attention.ts`, for Now, History and Home. `requests/:id/settle` only records that a
  person took care of it; a cloud group that fails afterwards asks again.
- What is chosen for a new person is decided in `choose.ts` (pure): what came with a person or a role leaves with it, what was added
  or taken out by hand is never touched. The draft (`web/draft.ts`) lives in memory and never holds a password.
- In a plan a value left out comes from the person copied; an empty text is empty on purpose.

## Membership review

- `membership.ts` is the one place that decides what may be removed: only a direct, ordinary, security group
  (AD) or a direct, static, cloud-mastered Microsoft 365/security group (Graph). Inherited, dynamic, primary,
  protected (critical, `adminCount`, well-known SID, built-in name, company list), distribution and unknown
  groups are never removable, and every reason is a code the screen words. Anything unproven is blocked.
- `review` is a POST: it keeps the last read (`provisioning_reviews`, five minutes) and shows when it was read.
- A change (`membership/changes`) asks for the person's own password again (counted, 5 wrong in 15 minutes
  stop it), a reason of at least ten characters, and the fingerprint of what was shown. It re-reads both
  directories, applies the same rules, records the attempt as `applying` before writing, writes only in
  live mode, then reads again to confirm. Provider errors are settled by looking: `applied`, `failed` or
  `uncertain`; an uncertain one is never retried by itself.
- Adding: Active Directory with the same refusals as at creation; Microsoft 365 only static cloud security or
  Microsoft 365 groups. Distribution lists and shared mailboxes are only shown (from the cache): no manual Exchange writes.
- A real change needs `adMembershipWrites` or `cloudMembershipWrites` (off by default), and in Active Directory the
  operator's own AD account, checked first and never stored.
