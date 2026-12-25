import { PassThrough } from 'node:stream';
import type { ManagedChildProcess } from '../../src/dev/orchestrator.js';

type ExitListener = (
  code: number | null,
  signal: NodeJS.Signals | null,
) => void;
type ErrorListener = (error: Error) => void;

/** Deterministic in-memory stand-in for a supervised child process. */
export class FakeChildProcess implements ManagedChildProcess {
  readonly stdout = new PassThrough();
  readonly stderr = new PassThrough();
  readonly killedSignals: NodeJS.Signals[] = [];
  #errorListeners: ErrorListener[] = [];
  #exitListeners: ExitListener[] = [];

  once(event: 'error', listener: (error: Error) => void): this;
  once(
    event: 'exit',
    listener: (code: number | null, signal: NodeJS.Signals | null) => void,
  ): this;
  once(
    event: 'error' | 'exit',
    listener:
      | ((error: Error) => void)
      | ((code: number | null, signal: NodeJS.Signals | null) => void),
  ): this {
    if (event === 'error') {
      this.#errorListeners.push(listener as ErrorListener);
    } else {
      this.#exitListeners.push(listener as ExitListener);
    }

    return this;
  }

  kill(signal: NodeJS.Signals = 'SIGTERM'): boolean {
    this.killedSignals.push(signal);
    return true;
  }

  /** Writes output, lets stream listeners observe it, then exits. */
  async finish(
    code: number,
    output: { readonly stdout?: string[]; readonly stderr?: string[] } = {},
  ): Promise<void> {
    await new Promise<void>((resolve) => setImmediate(resolve));
    for (const chunk of output.stdout ?? []) {
      this.stdout.write(chunk);
    }
    for (const chunk of output.stderr ?? []) {
      this.stderr.write(chunk);
    }
    // End both stdio streams so the supervisor, which settles once they close,
    // observes the same lifecycle a real child produces.
    this.stdout.end();
    this.stderr.end();
    await new Promise<void>((resolve) => setImmediate(resolve));
    for (const listener of this.#exitListeners.splice(0)) listener(code, null);
  }

  async fail(error: Error): Promise<void> {
    await new Promise<void>((resolve) => setImmediate(resolve));
    for (const listener of this.#errorListeners.splice(0)) listener(error);
  }
}
