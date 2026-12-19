import { exitOnFatal, loadConfig } from '@platform/core';
import { createApp } from './app.js';

const config = loadConfig(process.env);
const running = await createApp(config);
exitOnFatal(running.logger);
await running.app.listen(config.PORT, config.HOST);
running.logger.info({ host: config.HOST, port: config.PORT }, 'listening');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void running.close().then(() => process.exit(0)));
}
