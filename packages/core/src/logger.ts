import { pino, type Logger } from 'pino';

export type { Logger };

export function createLogger(level: string): Logger {
  return pino({
    level,
    redact: ['password', '*.password', 'newPassword', '*.newPassword', 'req.headers.cookie', 'req.headers["x-csrf-token"]'],
  });
}

/**
 * An error nobody handled leaves the process in a state nobody knows. It is written down and the process ends with a failure code, so
 * the service manager starts a clean one; carrying on would answer requests from an unknown state.
 */
export function exitOnFatal(
  logger: Pick<Logger, 'fatal'>,
  hooks: { on(event: 'uncaughtException' | 'unhandledRejection', listener: (error: unknown) => void): unknown; exit(code: number): void; wait?: (run: () => void) => void } = { on: (event, listener) => process.on(event, listener), exit: (code) => process.exit(code) },
): void {
  let ending = false;
  const end = (kind: string) => (error: unknown) => {
    if (ending) return;
    ending = true;
    logger.fatal({ err: error, kind }, 'unhandled error; stopping so the service restarts clean');
    // A moment for the line to be written out.
    (hooks.wait ?? ((run) => void setTimeout(run, 200)))(() => hooks.exit(1));
  };
  hooks.on('uncaughtException', end('uncaughtException'));
  hooks.on('unhandledRejection', end('unhandledRejection'));
}
