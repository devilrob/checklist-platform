import { exitOnFatal } from '@platform/core';
import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';

describe('an error nobody handled', () => {
  const setup = () => {
    const source = new EventEmitter();
    const lines: unknown[] = [];
    const exits: number[] = [];
    exitOnFatal({ fatal: ((...args: unknown[]) => lines.push(args)) as never }, { on: (event, listener) => source.on(event, listener), exit: (code) => exits.push(code), wait: (run) => run() });
    return { source, lines, exits };
  };

  it('is written down and ends the process with a failure code, once', () => {
    const { source, lines, exits } = setup();
    source.emit('uncaughtException', new Error('boom'));
    source.emit('unhandledRejection', new Error('second'));
    expect(exits).toEqual([1]);
    expect(lines).toHaveLength(1);
    expect(JSON.stringify(lines)).toContain('uncaughtException');
  });

  it('covers a rejected promise as well', () => {
    const { source, exits } = setup();
    source.emit('unhandledRejection', new Error('nobody caught this'));
    expect(exits).toEqual([1]);
  });
});
