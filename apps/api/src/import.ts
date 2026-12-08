/**
 * node import.js <module> --from <V7 folder> [--apply] [--company <name>]
 * Reads the V7 folder and writes into this installation's database.
 */
import { loadConfig, SecretStore } from '@platform/core';
import { connect, organizations, runMigrations } from '@platform/db';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { moduleImports } from './imports.js';
import { migrationSets } from './modules.js';

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { from: { type: 'string' }, apply: { type: 'boolean' }, company: { type: 'string' } },
  });
  const importer = moduleImports.find((entry) => entry.moduleId === positionals[0]);
  if (!importer || !values.from) {
    throw new Error(`Usage: import <${moduleImports.map((entry) => entry.moduleId).join('|')}> --from <V7 folder> [--apply]`);
  }
  const config = loadConfig(process.env);
  await runMigrations(config.DATABASE_URL, migrationSets);
  const database = connect(config.DATABASE_URL);
  try {
    const companies = await database.db.select({ id: organizations.id, name: organizations.name }).from(organizations);
    const matching = values.company ? companies.filter((company) => company.name === values.company) : companies;
    if (matching.length !== 1) {
      throw new Error(companies.length ? 'Choose the company with --company <name>.' : 'Finish the first setup in the application before importing.');
    }
    const report = await importer.run({
      db: database.db,
      orgId: matching[0]!.id,
      secrets: new SecretStore(database.db, config.APP_MASTER_KEY, config.APP_MASTER_KEY_PREVIOUS),
      folder: resolve(values.from),
      apply: values.apply ?? false,
    });
    console.log(report.applied ? 'Imported.' : 'Trial run: nothing was written. Add --apply to import.');
    for (const [label, count] of Object.entries(report.counts)) console.log(`  ${label}: ${count}`);
    for (const note of report.notes) console.log(`  ${note}`);
  } finally {
    await database.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
