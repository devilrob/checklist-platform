/**
 * The PowerShell the platform runs against Active Directory. Each script reads one base64 JSON document from
 * standard input (so accents and passwords never touch the command line or the console code page) and prints one
 * line of JSON. They are embedded here so a release needs no loose files.
 */

const PRELUDE = String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Import-Module ActiveDirectory -ErrorAction Stop
$raw = [Console]::In.ReadToEnd().Trim()
$in = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($raw)) | ConvertFrom-Json
$cred = $null
if ($in.credentialUsername -and $in.credentialPassword) {
  $cred = [pscredential]::new([string]$in.credentialUsername, (ConvertTo-SecureString ([string]$in.credentialPassword) -AsPlainText -Force))
}
$in.credentialPassword = $null
$server = [string]$in.server
function Add-Common($h) { if ($cred) { $h.Credential = $cred }; if ($server) { $h.Server = $server } }
function Escape-Ldap([string]$v) { return $v.Replace('\','\5c').Replace('*','\2a').Replace('(','\28').Replace(')','\29').Replace(([string][char]0),'\00') }
function Out-Json($o) { $o | ConvertTo-Json -Depth 6 -Compress }
`;

/** Exchange Online is reached with its own module and certificate: nothing of Active Directory is loaded for it. */
const exchangePrelude = (commands: string[]) => `${String.raw`$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$raw = [Console]::In.ReadToEnd().Trim()
$in = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($raw)) | ConvertFrom-Json
Import-Module ExchangeOnlineManagement -MinimumVersion 3.1.0 -ErrorAction Stop
function Out-Json($o) { $o | ConvertTo-Json -Depth 6 -Compress }
Connect-ExchangeOnline -AppId ([string]$in.appId) -Organization ([string]$in.organization) -CertificateThumbprint ([string]$in.thumbprint) -ShowBanner:$false -ShowProgress $false -CommandName @(`}${commands.map((name) => `'${name}'`).join(',')}${String.raw`) -ErrorAction Stop
`}`;

const body = (text: string) => `${PRELUDE}${text}`;

export const SCRIPTS = {
  'check-credential.ps1': body(String.raw`
if (-not $cred) { throw 'No account was given.' }
$p = @{}
Add-Common $p
try { Get-ADRootDSE @p | Out-Null; Out-Json @{ ok = $true } }
catch [System.Security.Authentication.AuthenticationException] { Out-Json @{ ok = $false } }
catch {
  if ([string]$_.Exception.Message -match 'rejected the client credentials|user name or password|logon failure') { Out-Json @{ ok = $false } } else { throw }
}
`),
  'get-user.ps1': body(String.raw`
$safe = Escape-Ldap ([string]$in.identity)
$p = @{
  LDAPFilter = "(&(objectCategory=person)(objectClass=user)(|(sAMAccountName=$safe)(userPrincipalName=$safe)))"
  Properties = @('sAMAccountName','userPrincipalName','distinguishedName','displayName','department','physicalDeliveryOfficeName','title','company','description','memberOf','proxyAddresses')
  ResultSetSize = 2
}
Add-Common $p
$u = @(Get-ADUser @p) | Select-Object -First 1
if (-not $u) { Out-Json @{ found = $false }; exit 0 }
Out-Json @{
  found = $true
  sam = [string]$u.SamAccountName; upn = [string]$u.UserPrincipalName; dn = [string]$u.DistinguishedName; displayName = [string]$u.DisplayName
  department = [string]$u.Department; office = [string]$u.physicalDeliveryOfficeName; title = [string]$u.Title; company = [string]$u.Company; description = [string]$u.Description
  memberOf = @($u.MemberOf | ForEach-Object { [string]$_ }); proxyAddresses = @($u.proxyAddresses | ForEach-Object { [string]$_ })
}
`),
  'search-groups.ps1': body(String.raw`
$safe = Escape-Ldap ([string]$in.query)
$limit = [int]$in.limit
if ($limit -lt 1 -or $limit -gt 200) { $limit = 50 }
$p = @{
  LDAPFilter = "(|(name=*$safe*)(sAMAccountName=*$safe*))"
  Properties = @('adminCount','groupCategory','groupScope','groupType','objectSid','isCriticalSystemObject')
  ResultSetSize = $limit
}
Add-Common $p
$items = @(Get-ADGroup @p | ForEach-Object {
  @{ dn = [string]$_.DistinguishedName; cn = [string]$_.Name; adminCount = $(if ($null -eq $_.adminCount) { $null } else { [int]$_.adminCount }); category = [string]$_.GroupCategory; scope = [string]$_.GroupScope; groupType = [int64]$_.groupType; sid = [string]$_.objectSid.Value; critical = [bool]$_.isCriticalSystemObject }
})
Out-Json @{ items = $items }
`),
  'get-groups.ps1': body(String.raw`
$items = @()
foreach ($dn in @($in.dns)) {
  try {
    $p = @{ Identity = [string]$dn; Properties = @('adminCount','groupCategory','groupScope','groupType','objectSid','isCriticalSystemObject'); ErrorAction = 'Stop' }
    Add-Common $p
    $g = Get-ADGroup @p
    $items += @{ dn = [string]$g.DistinguishedName; cn = [string]$g.Name; adminCount = $(if ($null -eq $g.adminCount) { $null } else { [int]$g.adminCount }); category = [string]$g.GroupCategory; scope = [string]$g.GroupScope; groupType = [int64]$g.groupType; sid = [string]$g.objectSid.Value; critical = [bool]$g.isCriticalSystemObject }
  } catch {
    # A group that cannot be read is left out: the caller treats it as unconfirmed.
  }
}
Out-Json @{ items = $items }
`),
  'list-ous.ps1': body(String.raw`
$p = @{ Filter = '*'; Properties = @('DistinguishedName','Name') }
if ($in.baseDn) { $p.SearchBase = [string]$in.baseDn }
Add-Common $p
$q = ([string]$in.query).ToLowerInvariant()
$all = @(Get-ADOrganizationalUnit @p | Where-Object { -not $q -or $_.Name.ToLowerInvariant().Contains($q) -or $_.DistinguishedName.ToLowerInvariant().Contains($q) } | Select-Object -First 100)
Out-Json @{ items = @($all | ForEach-Object { @{ dn = [string]$_.DistinguishedName; name = [string]$_.Name } }) }
`),
  'list-computers.ps1': body(String.raw`
$p = @{
  LDAPFilter = '(&(objectCategory=computer)(!(userAccountControl:1.2.840.113556.1.4.803:=2)))'
  Properties = @('Name','DNSHostName','OperatingSystem','lastLogonTimestamp','whenChanged','Description')
  ResultPageSize = 500
  ResultSetSize = $null
}
if ($in.baseDn) { $p.SearchBase = [string]$in.baseDn }
Add-Common $p
$format = 'yyyy-MM-ddTHH:mm:ssZ'
$items = @(Get-ADComputer @p | ForEach-Object {
  # 0 and the largest number mean "never".
  $logon = ''
  if ($_.lastLogonTimestamp -gt 0 -and $_.lastLogonTimestamp -lt [int64]::MaxValue) { $logon = [DateTime]::FromFileTimeUtc([int64]$_.lastLogonTimestamp).ToString($format) }
  $changed = ''
  if ($_.whenChanged) { $changed = $_.whenChanged.ToUniversalTime().ToString($format) }
  @{ name = [string]$_.Name; dnsHostName = [string]$_.DNSHostName; operatingSystem = [string]$_.OperatingSystem; lastLogon = $logon; whenChanged = $changed; description = [string]$_.Description }
})
Out-Json @{ items = $items }
`),
  'similar-users.ps1': body(String.raw`
$safe = Escape-Ldap ([string]$in.department)
$limit = [int]$in.limit
if ($limit -lt 1 -or $limit -gt 5000) { $limit = 2000 }
$p = @{
  # Active people only (the disabled bit is off). The caller compares the department exactly; this only narrows the search.
  LDAPFilter = "(&(objectCategory=person)(objectClass=user)(!(userAccountControl:1.2.840.113556.1.4.803:=2))(department=*$safe*))"
  Properties = @('sAMAccountName','userPrincipalName','displayName','department','physicalDeliveryOfficeName','title','memberOf','proxyAddresses')
  ResultSetSize = $limit + 1
}
Add-Common $p
$all = @(Get-ADUser @p)
$items = @($all | Select-Object -First $limit | ForEach-Object {
  @{ sam = [string]$_.SamAccountName; upn = [string]$_.UserPrincipalName; displayName = [string]$_.DisplayName; department = [string]$_.Department; office = [string]$_.physicalDeliveryOfficeName; title = [string]$_.Title; addresses = @($_.proxyAddresses | Where-Object { $_ -like 'smtp:*' } | ForEach-Object { [string]$_ }); memberOf = @($_.MemberOf | ForEach-Object { [string]$_ }) }
})
Out-Json @{ truncated = ($all.Count -gt $limit); items = $items }
`),
  'profile-scopes.ps1': body(String.raw`
$p = @{
  LDAPFilter = '(&(objectCategory=person)(objectClass=user)(!(userAccountControl:1.2.840.113556.1.4.803:=2))(department=*))'
  Properties = @('department','physicalDeliveryOfficeName','title')
  ResultSetSize = 20000
}
Add-Common $p
$seen = @{}
foreach ($u in @(Get-ADUser @p)) {
  $key = "$($u.Department)|$($u.physicalDeliveryOfficeName)|$($u.Title)"
  if (-not $seen.ContainsKey($key)) { $seen[$key] = @{ department = [string]$u.Department; office = [string]$u.physicalDeliveryOfficeName; title = [string]$u.Title } }
}
Out-Json @{ items = @($seen.Values) }
`),
  'probe-exchange.ps1': `${exchangePrelude(['Get-Recipient', 'Get-Mailbox', 'Set-Mailbox', 'Get-EXOMailbox', 'Get-DistributionGroup', 'Get-DistributionGroupMember', 'Add-DistributionGroupMember', 'Get-MailboxPermission', 'Add-MailboxPermission', 'Get-RecipientPermission', 'Add-RecipientPermission'])}${String.raw`
# Reads only: nothing in Exchange is changed by asking.
try {
  $commands = @{}
  foreach ($name in @('Get-Recipient','Get-Mailbox','Set-Mailbox','Get-EXOMailbox','Get-DistributionGroup','Get-DistributionGroupMember','Add-DistributionGroupMember','Get-MailboxPermission','Add-MailboxPermission','Get-RecipientPermission','Add-RecipientPermission')) {
    $commands[$name] = [bool](Get-Command $name -ErrorAction SilentlyContinue)
  }
  $reads = @{ recipient = $false; distributionGroup = $false; mailbox = $false }
  $lastError = ''
  foreach ($pair in @(@('recipient','Get-Recipient'), @('distributionGroup','Get-DistributionGroup'), @('mailbox','Get-EXOMailbox'))) {
    try { & $pair[1] -ResultSize 1 -ErrorAction Stop -WarningAction SilentlyContinue | Out-Null; $reads[$pair[0]] = $true }
    catch { $lastError = [string]$_.Exception.Message }
  }
  $certificate = @{ found = $false; privateKey = $false; expiresAt = '' }
  foreach ($store in @('Cert:\LocalMachine\My', 'Cert:\CurrentUser\My')) {
    $found = Get-ChildItem $store -ErrorAction SilentlyContinue | Where-Object { $_.Thumbprint -eq [string]$in.thumbprint } | Select-Object -First 1
    if ($found) { $certificate = @{ found = $true; privateKey = [bool]$found.HasPrivateKey; expiresAt = $found.NotAfter.ToUniversalTime().ToString('o') }; break }
  }
  $module = Get-Module ExchangeOnlineManagement | Sort-Object Version -Descending | Select-Object -First 1
  Out-Json @{ moduleVersion = [string]$module.Version; certificate = $certificate; reads = $reads; commands = $commands; error = $lastError }
} finally {
  Disconnect-ExchangeOnline -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
}
`}`,
  'read-recipient.ps1': `${exchangePrelude(['Get-Recipient', 'Get-Mailbox'])}${String.raw`
# Reads one recipient and nothing else: whether Exchange knows the person yet, and whether the mailbox exists.
try {
  $address = [string]$in.user
  $found = Get-Recipient -Identity $address -ErrorAction SilentlyContinue -WarningAction SilentlyContinue | Select-Object -First 1
  if (-not $found) { Out-Json @{ found = $false; mailbox = $false; type = ''; hidden = $false }; exit 0 }
  $box = Get-Mailbox -Identity $address -ErrorAction SilentlyContinue -WarningAction SilentlyContinue | Select-Object -First 1
  Out-Json @{ found = $true; mailbox = [bool]$box; type = [string]$found.RecipientTypeDetails; hidden = [bool]$found.HiddenFromAddressListsEnabled }
} finally {
  Disconnect-ExchangeOnline -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
}
`}`,
  'shared-mailboxes.ps1': `${exchangePrelude(['Get-Mailbox', 'Get-Recipient', 'Get-MailboxPermission', 'Get-RecipientPermission', 'Get-EXORecipientPermission'])}${String.raw`
try {
  $all = @(Get-Mailbox -RecipientTypeDetails SharedMailbox -ResultSize Unlimited)
  $boxes = [System.Collections.Generic.List[object]]::new()
  $grants = [System.Collections.Generic.List[object]]::new()
  $failed = [System.Collections.Generic.List[object]]::new()
  $fullFailures = 0
  $addresses = @{}
  $lastError = ''
  $useExo = $null -ne (Get-Command 'Get-EXORecipientPermission' -ErrorAction SilentlyContinue)
  foreach ($m in $all) {
    $id = [string]$m.Identity
    $boxes.Add(@{ identity = $id; name = [string]$m.DisplayName; smtp = [string]$m.PrimarySmtpAddress })
    try {
      Get-MailboxPermission -Identity $id | Where-Object { [string]$_.IsInherited -ne 'True' -and [string]$_.Deny -ne 'True' -and ($_.AccessRights -contains 'FullAccess') -and ([string]$_.User -notmatch '^NT AUTHORITY') } |
        ForEach-Object { $grants.Add(@{ mailbox = $id; trustee = [string]$_.User; right = 'FullAccess' }) }
    } catch { $fullFailures += 1; $lastError = [string]$_.Exception.Message; $failed.Add(@{ mailbox = $id; right = 'FullAccess' }) }
    # Delegates come as directory names, which match nobody: each is turned into its address.
    foreach ($delegate in @($m.GrantSendOnBehalfTo)) {
      $who = [string]$delegate
      if (-not $who) { continue }
      if (-not $addresses.ContainsKey($who)) {
        try { $addresses[$who] = [string](Get-Recipient -Identity $who -ErrorAction Stop).PrimarySmtpAddress } catch { $addresses[$who] = '' }
      }
      if ($addresses[$who]) { $grants.Add(@{ mailbox = $id; trustee = $addresses[$who]; right = 'SendOnBehalf' }) }
      else {
        $grants.Add(@{ mailbox = $id; trustee = $who; right = 'SendOnBehalf' })
        $failed.Add(@{ mailbox = $id; right = 'SendOnBehalf' })
      }
    }
    try {
      $sendAs = if ($useExo) { Get-EXORecipientPermission -Identity $id } else { Get-RecipientPermission -Identity $id }
      @($sendAs) | Where-Object { (@($_.AccessRights) -join ',') -match 'SendAs' -and [string]$_.IsInherited -ne 'True' -and [string]$_.AccessControlType -ne 'Deny' -and ([string]$_.Trustee -notmatch '^NT AUTHORITY') } |
        ForEach-Object { $grants.Add(@{ mailbox = $id; trustee = [string]$_.Trustee; right = 'SendAs' }) }
    } catch { $failed.Add(@{ mailbox = $id; right = 'SendAs' }) }
  }
  if ($all.Count -gt 0 -and $fullFailures -eq $all.Count) { throw "No mailbox permission could be read: $lastError" }
  Out-Json @{ mailboxes = @($boxes); grants = @($grants); failed = @($failed) }
} finally {
  Disconnect-ExchangeOnline -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
}
`}`,
  'apply-exchange.ps1': `${exchangePrelude(['Get-Recipient', 'Get-Mailbox', 'Set-Mailbox', 'Get-DistributionGroup', 'Add-DistributionGroupMember', 'Get-MailboxPermission', 'Add-MailboxPermission', 'Get-RecipientPermission', 'Add-RecipientPermission'])}${String.raw`
$user = [string]$in.user
$results = [System.Collections.Generic.List[object]]::new()
function Add-Result($id, $result, $reason) { $results.Add(@{ id = [string]$id; result = $result; reason = [string]$reason }) }
# Whether the person already has a permission on a mailbox, is denied it, or gets it some other way.
function Get-Held($mailbox, $right, $target) {
  if ($right -eq 'SendOnBehalf') {
    # Exchange names delegates in several ways; any of the account's own identifiers counts.
    $names = @($user, [string]$target.Name, [string]$target.Alias, [string]$target.PrimarySmtpAddress, [string]$target.Identity, [string]$target.ExternalDirectoryObjectId, [string]$target.Guid, [string]$target.DistinguishedName) | Where-Object { $_ }
    $box = Get-Mailbox -Identity $mailbox -ErrorAction Stop
    if (@($box.GrantSendOnBehalfTo | ForEach-Object { [string]$_ } | Where-Object { $names -contains $_ }).Count) { return 'has' }
    return 'none'
  }
  if ($right -eq 'FullAccess') { $rows = @(Get-MailboxPermission -Identity $mailbox -User $user -ErrorAction Stop | Where-Object { $_.AccessRights -contains 'FullAccess' }) }
  else { $rows = @(Get-RecipientPermission -Identity $mailbox -Trustee $user -ErrorAction Stop | Where-Object { $_.AccessRights -contains 'SendAs' }) }
  if (@($rows | Where-Object { [string]$_.Deny -eq 'True' -or [string]$_.AccessControlType -eq 'Deny' }).Count) { return 'denied' }
  if (@($rows | Where-Object { [string]$_.IsInherited -ne 'True' }).Count) { return 'has' }
  if ($rows.Count) { return 'inherited' }
  return 'none'
}
# Permission problems do not fix themselves; anything else is worth trying again.
function Add-Failure($id, $message) {
  if ($message -match "isn't within|don't have|not allowed|is not recognized|Access Denied|RBAC") { Add-Result $id 'refused' "The application is not allowed to do this in Exchange: $message" }
  else { Add-Result $id 'wait' $message }
}
try {
  $target = $null
  try { $target = Get-Recipient -Identity $user -ErrorAction Stop } catch {
    foreach ($i in @($in.items)) { Add-Result $i.id 'wait' 'The account is not in Exchange Online yet.' }
  }
  if ($target) {
    foreach ($i in @($in.items)) {
      $where = [string]$i.target
      try {
        if ($i.kind -eq 'distribution') { $resource = Get-DistributionGroup -Identity $where -ErrorAction Stop }
        else { $resource = Get-Mailbox -Identity $where -ErrorAction Stop }
      } catch {
        $message = [string]$_.Exception.Message
        if ($message -match "couldn't be found|could not be found|wasn't found") { Add-Result $i.id 'refused' 'It no longer exists in Exchange.' } else { Add-Failure $i.id $message }
        continue
      }
      try {
        if ($i.kind -eq 'distribution') {
          if ([string]$resource.IsDirSynced -eq 'True') { Add-Result $i.id 'refused' 'The list is managed in Active Directory: add the person there.'; continue }
          try { Add-DistributionGroupMember -Identity $where -Member $user -BypassSecurityGroupManagerCheck -ErrorAction Stop; Add-Result $i.id 'added' '' }
          catch { if ([string]$_.Exception.Message -match 'already a member') { Add-Result $i.id 'already' '' } else { throw } }
          continue
        }
        # A new account is never given access to somebody's own mailbox.
        if ([string]$resource.RecipientTypeDetails -ne 'SharedMailbox') { Add-Result $i.id 'refused' 'It is not a shared mailbox.'; continue }
        $right = [string]$i.right
        $held = Get-Held $where $right $target
        if ($held -eq 'has') { Add-Result $i.id 'already' ''; continue }
        if ($held -eq 'denied') { Add-Result $i.id 'refused' 'There is a rule that denies this permission: review it in Exchange.'; continue }
        if ($held -eq 'inherited') { Add-Result $i.id 'refused' 'The person already gets this permission some other way.'; continue }
        if ($right -eq 'FullAccess') { Add-MailboxPermission -Identity $where -User $user -AccessRights FullAccess -InheritanceType All -ErrorAction Stop | Out-Null }
        elseif ($right -eq 'SendAs') { Add-RecipientPermission -Identity $where -Trustee $user -AccessRights SendAs -Confirm:$false -ErrorAction Stop | Out-Null }
        elseif ($right -eq 'SendOnBehalf') { Set-Mailbox -Identity $where -GrantSendOnBehalfTo @{ Add = $user } -ErrorAction Stop }
        else { Add-Result $i.id 'refused' 'Unknown permission.'; continue }
        # Read back: a write that does not show yet is looked at again later, never assumed.
        if ((Get-Held $where $right $target) -eq 'has') { Add-Result $i.id 'added' '' } else { Add-Result $i.id 'wait' 'Written, but Exchange does not show it yet.' }
      } catch { Add-Failure $i.id ([string]$_.Exception.Message) }
    }
  }
  Out-Json @{ results = @($results) }
} finally {
  Disconnect-ExchangeOnline -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
}
`}`,
  'create-user.ps1': body(String.raw`
$securePassword = ConvertTo-SecureString ([string]$in.password) -AsPlainText -Force
$in.password = $null
$props = @{
  SamAccountName = [string]$in.sam; UserPrincipalName = [string]$in.upn; Name = [string]$in.displayName; DisplayName = [string]$in.displayName
  GivenName = [string]$in.givenName; Surname = [string]$in.surname; Path = [string]$in.targetOu
  AccountPassword = $securePassword; Enabled = $true; ChangePasswordAtLogon = $true
}
foreach ($pair in @(@('Department','department'),@('Office','office'),@('Title','title'),@('Company','company'),@('Description','description'))) {
  if ($in.($pair[1])) { $props[$pair[0]] = [string]$in.($pair[1]) }
}
Add-Common $props
$proxy = @($in.proxyAddresses | Where-Object { $_ })
# Set at creation so a failure afterwards cannot leave an account that is reported as failed.
if ($proxy.Count -gt 0) { $props.OtherAttributes = @{ proxyAddresses = [string[]]$proxy } }
New-ADUser @props
# The account exists from here: say so before anything else can fail or time out.
[Console]::Out.WriteLine('CUH_ACCOUNT_CREATED')
[Console]::Out.Flush()
$g = @{ Identity = [string]$in.sam; Properties = @('DistinguishedName','UserPrincipalName') }
Add-Common $g
$u = Get-ADUser @g
Out-Json @{ sam = [string]$u.SamAccountName; upn = [string]$u.UserPrincipalName; dn = [string]$u.DistinguishedName }
`),
  'search-users.ps1': body(String.raw`
$safe = Escape-Ldap ([string]$in.query)
$p = @{
  LDAPFilter = "(&(objectCategory=person)(objectClass=user)(|(displayName=*$safe*)(sAMAccountName=*$safe*)(userPrincipalName=*$safe*)(mail=*$safe*)))"
  Properties = @('sAMAccountName','userPrincipalName','displayName','department','title')
  ResultSetSize = 26
}
Add-Common $p
$all = @(Get-ADUser @p)
$items = @($all | Select-Object -First 25 | ForEach-Object {
  @{ sam = [string]$_.SamAccountName; upn = [string]$_.UserPrincipalName; displayName = [string]$_.DisplayName; department = [string]$_.Department; title = [string]$_.Title; enabled = [bool]$_.Enabled }
})
Out-Json @{ truncated = ($all.Count -gt 25); items = $items }
`),
  'get-memberships.ps1': body(String.raw`
$safe = Escape-Ldap ([string]$in.identity)
$p = @{
  LDAPFilter = "(&(objectCategory=person)(objectClass=user)(|(sAMAccountName=$safe)(userPrincipalName=$safe)))"
  Properties = @('sAMAccountName','userPrincipalName','distinguishedName','memberOf','primaryGroupID')
  ResultSetSize = 2
}
Add-Common $p
$u = @(Get-ADUser @p) | Select-Object -First 1
if (-not $u) { Out-Json @{ found = $false }; exit 0 }
$escapedDn = $u.DistinguishedName.Replace('\','\5c').Replace('*','\2a').Replace('(','\28').Replace(')','\29')
# Direct and inherited memberships in one query (the chain matching rule), plus the primary group below.
$g = @{
  LDAPFilter = "(member:1.2.840.113556.1.4.1941:=$escapedDn)"
  Properties = @('adminCount','groupCategory','groupScope','groupType','objectSid','isCriticalSystemObject','memberOf')
}
Add-Common $g
$all = @(Get-ADGroup @g)
$byDn = @{}
foreach ($x in $all) { $byDn[[string]$x.DistinguishedName] = $x }
$primary = $null
if ($u.primaryGroupID) {
  $domainSid = ([string]$u.SID.Value).Substring(0, ([string]$u.SID.Value).LastIndexOf('-'))
  $pp = @{ Identity = "$domainSid-$($u.primaryGroupID)"; Properties = @('adminCount','groupCategory','groupScope','groupType','objectSid','isCriticalSystemObject','memberOf') }
  Add-Common $pp
  try { $primary = Get-ADGroup @pp } catch { $primary = $null }
  if ($primary) {
    $byDn[[string]$primary.DistinguishedName] = $primary
    # Users are not listed in their primary group's member attribute, so its parents are found from the group itself.
    $primaryDn = ([string]$primary.DistinguishedName).Replace('\','\5c').Replace('*','\2a').Replace('(','\28').Replace(')','\29')
    $pa = @{ LDAPFilter = "(member:1.2.840.113556.1.4.1941:=$primaryDn)"; Properties = @('adminCount','groupCategory','groupScope','groupType','objectSid','isCriticalSystemObject','memberOf') }
    Add-Common $pa
    foreach ($x in @(Get-ADGroup @pa)) { $byDn[[string]$x.DistinguishedName] = $x }
  }
}
$items = @($byDn.Values | ForEach-Object {
  @{ dn = [string]$_.DistinguishedName; cn = [string]$_.Name; adminCount = $(if ($null -eq $_.adminCount) { $null } else { [int]$_.adminCount }); category = [string]$_.GroupCategory; scope = [string]$_.GroupScope; groupType = [int64]$_.groupType; sid = [string]$_.objectSid.Value; critical = [bool]$_.isCriticalSystemObject; memberOf = @($_.memberOf | ForEach-Object { [string]$_ }) }
})
Out-Json @{ found = $true; enabled = [bool]$u.Enabled; sam = [string]$u.SamAccountName; upn = [string]$u.UserPrincipalName; dn = [string]$u.DistinguishedName; primaryGroupId = $(if ($u.primaryGroupID) { [int]$u.primaryGroupID } else { $null }); direct = @($u.memberOf | ForEach-Object { [string]$_ }); items = $items }
`),
  'remove-groups.ps1': body(String.raw`
$applied = @()
$errors = @()
foreach ($group in @($in.groups)) {
  try {
    $p = @{ Identity = [string]$group; Members = [string]$in.sam; Confirm = $false; ErrorAction = 'Stop' }
    Add-Common $p
    Remove-ADGroupMember @p
    $applied += [string]$group
  } catch {
    $errors += @{ group = [string]$group; error = [string]$_.Exception.Message }
  }
}
Out-Json @{ applied = $applied; errors = $errors }
`),
  'add-groups.ps1': body(String.raw`
$applied = @()
$errors = @()
foreach ($group in @($in.groups)) {
  try {
    $p = @{ Identity = [string]$group; Members = [string]$in.sam; ErrorAction = 'Stop' }
    Add-Common $p
    Add-ADGroupMember @p
    $applied += [string]$group
  } catch {
    $errors += @{ group = [string]$group; error = [string]$_.Exception.Message }
  }
}
Out-Json @{ applied = $applied; errors = $errors }
`),
} as const;

export type ScriptName = keyof typeof SCRIPTS;
