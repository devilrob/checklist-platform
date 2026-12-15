import { loadConfig } from '@platform/core';
import { createApp } from './app.js';

const config = loadConfig(process.env);
// TRIAL ONLY: this release refuses to start so the automatic return to the previous version can be seen. Never merged.
throw new Error('Deliberate failure: update rollback trial');
const running = await createApp(config);
await running.app.listen(config.PORT, config.HOST);
running.logger.info({ host: config.HOST, port: config.PORT }, 'listening');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void running.close().then(() => process.exit(0)));
}
