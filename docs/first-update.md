# First update trial

A rehearsal of the whole path with a real GitHub release, before any production server depends on it. It needs two
versions: the one you install (**A**, for example `8.0.0-rc.2`) and a later one you publish only to be installed over it (**B**, for
example `8.0.0-rc.3`). Use a pre-release for both and a test machine or `C:\PlatformTrial`, never production.

## 1. The token (once)

The server only needs to read releases of this one repository.

1. GitHub, top-right photo → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** →
   **Generate new token**.
2. Name: `platform-updates-<server>`. Expiration: one year (put the renewal date in your calendar).
3. **Resource owner:** the account or organization that owns the repository.
4. **Repository access:** *Only select repositories* → `checklist-platform`.
5. **Permissions → Repository permissions:** *Contents* = **Read-only**. Nothing else (*Metadata* read-only is added by itself).
6. **Generate token** and copy it once: GitHub does not show it again. Keep it in your password manager.

Check it without exposing it (it asks for the token hidden and writes nothing). Replace `OWNER/REPO` with your repository:

```powershell
$t = Read-Host -AsSecureString 'Token'; $p = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($t))
Invoke-RestMethod https://api.github.com/repos/OWNER/REPO -Headers @{ Authorization = "Bearer $p"; 'User-Agent' = 'check' } | Select-Object full_name, private
```

It must print the repository. If it says *Not Found*, the repository was not selected in step 4.

## 2. Publish A and install it

```powershell
pnpm install; pnpm build
pnpm publish-release --key C:\keys\platform\release.key --winsw <WinSW-x64.exe> --pgsql <pgsql folder>
```

It prints what it would publish and stops. Publishing needs `--yes` (and your decision). Then download `Install.cmd`, `Install.ps1`, the
`platform-<A>.zip`, `platform-<A>.json` and `release.pub` from the release page into one folder and double-click
`Install.cmd`. It asks for the install folder (type `C:\PlatformTrial`), and when it asks for the update repository press Enter for the proposed one and paste the token (hidden; it is checked against GitHub when you press Enter).

Both versions are pre-releases, which the default channel (`stable`) never offers. Edit `C:\PlatformTrial\config\.env`, set `UPDATE_CHANNEL=next`, and restart the service `Checklist Platform` so the application sees it.

## 3. Publish B and update

Raise `version` in `package.json` and add a `## <B>` section to `CHANGELOG.md`, merge to `main`, then publish as in step 2 (without
`--pgsql`: B is then a lighter, application-only update). On the installed system:

- Open the application → **System status** → the **Updates** card shows B and its notes → **Update now**.
- Or `C:\PlatformTrial\Update.cmd`, or `platform.cmd check-update --root C:\PlatformTrial` to only look.

## 4. What to check

- The card shows each step and, at the end, *Now running version B*; **System status** shows B.
- `data\backups` has a `before-update` backup.
- Failure path: publish a B whose signature you broke (or point `UPDATE_REPOSITORY` to a repository without releases): the card says it did not complete and A keeps running.
- Remove the trial (`platform.cmd services --remove`) when done.
