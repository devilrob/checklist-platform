/**
 * node recover-admin.js <email>
 * For when nobody can manage the installation any more: gives an existing local account the administrator role again. It creates no
 * account and changes neither the password nor the second factor.
 */
import { loadConfig } from '@platform/core';
import { connect, runMigrations } from '@platform/db';
import { migrationSets } from './modules.js';
import { recoverAdmin } from './recovery.js';

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error('Usage: recover-admin <email of an existing local account>');
  const config = loadConfig(process.env);
  await runMigrations(config.DATABASE_URL, migrationSets);
  const database = connect(config.DATABASE_URL);
  try {
    const result = await recoverAdmin(database.db, email);
    if (result === 'not_found') throw new Error('There is no account with that email.');
    if (result === 'directory_account') throw new Error('That account signs in through the company directory; give its directory group the Administrators permissions instead.');
    console.log('The account is an active administrator again. Its password and second factor were not touched.');
  } finally {
    await database.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
