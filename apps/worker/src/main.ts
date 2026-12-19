import { createLogger, exitOnFatal, loadConfig } from '@platform/core';
import { startWorker } from './worker.js';

const config = loadConfig(process.env);
const logger = createLogger(config.LOG_LEVEL);
exitOnFatal(logger);
const worker = await startWorker(config, logger);
logger.info('worker started');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void worker.stop().then(() => process.exit(0)));
}
