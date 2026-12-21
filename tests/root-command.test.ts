import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CommanderError } from 'commander';
import { describe, expect, it, vi } from 'vitest';
import { createRootCommand } from '../src/commands/root.js';
import { repositoryRoot } from './helpers/index.js';

const packageJson = JSON.parse(
  readFileSync(resolve(repositoryRoot, 'package.json'), 'utf8'),
) as { name: string; description: string; bin: Record<string, string> };

const executableName = Object.keys(packageJson.bin ?? {})[0];

describe('StellarForge root command', () => {
  it('derives root identity from the package manifest', () => {
    const program = createRootCommand('1.2.3');

    expect(program.name()).toBe(executableName);
    expect(program.description()).toBe(packageJson.description);
    expect(program.commands.map((command) => command.name())).toEqual([
      'doctor',
      'new',
      'dev',
      'test',
      'deploy',
      'validate',
    ]);
  });

  it('provides useful global help information', () => {
    const help = createRootCommand('1.2.3').helpInformation();

    expect(help).toContain(`Usage: ${executableName} [options] [command]`);
    expect(help).toContain(packageJson.description);
    expect(help).toContain('doctor');
    expect(help).toContain('new');
    expect(help).toContain('dev');
    expect(help).toContain('test');
    expect(help).toContain('deploy');
    expect(help).toContain('validate');
    expect(help).toContain('-V, --version');
    expect(help).toContain('-h, --help');
  });

  it('exposes exactly the implemented v1 command inventory in global help', () => {
    const help = createRootCommand('1.2.3').helpInformation();

    const implemented = ['doctor', 'new', 'dev', 'test', 'deploy', 'validate'];
    for (const cmd of implemented) {
      expect(help).toContain(cmd);
    }

    const notAdvertised = ['add', 'plugin', 'remote-template'];
    for (const cmd of notAdvertised) {
      expect(help).not.toContain(`add command`);
      expect(help).not.toMatch(new RegExp(`\\b${cmd}\\b`));
    }
  });

  describe('help and version invocation matrix', () => {
    const subcommands = ['doctor', 'new', 'dev', 'test', 'deploy', 'validate'] as const;

    function parseArgs(argv: readonly string[]) {
      const stdout: string[] = [];
      const stderr: string[] = [];
      const outputConfig = {
        writeOut: (str: string) => stdout.push(str),
        writeErr: (str: string) => stderr.push(str),
      };
      const program = createRootCommand('1.2.3');
      program.configureOutput(outputConfig);

      const actionSpies = program.commands.map((cmd) => {
        cmd.configureOutput(outputConfig);
        const spy = vi.fn();
        cmd.action(spy);
        return spy;
      });

      let caught: CommanderError | undefined;
      try {
        program.parse(['node', executableName, ...argv]);
      } catch (err) {
        if (err instanceof CommanderError) {
          caught = err;
        } else {
          throw err;
        }
      }

      return {
        caught,
        stdout: stdout.join(''),
        stderr: stderr.join(''),
        actionCalls: actionSpies.reduce((sum, spy) => sum + spy.mock.calls.length, 0),
      };
    }

    it('handles root --help and -h with exit code 0 and no subcommand execution', () => {
      for (const flag of ['--help', '-h']) {
        const res = parseArgs([flag]);
        expect(res.caught?.code).toBe('commander.helpDisplayed');
        expect(res.caught?.exitCode).toBe(0);
        expect(res.stdout).toContain(`Usage: ${executableName} [options] [command]`);
        expect(res.stderr).toBe('');
        expect(res.actionCalls).toBe(0);
      }
    });

    it('handles root --version and -V with exit code 0 and no subcommand execution', () => {
      for (const flag of ['--version', '-V']) {
        const res = parseArgs([flag]);
        expect(res.caught?.code).toBe('commander.version');
        expect(res.caught?.exitCode).toBe(0);
        expect(res.stdout.trim()).toBe('1.2.3');
        expect(res.stderr).toBe('');
        expect(res.actionCalls).toBe(0);
      }
    });

    it('handles --help before and after every subcommand without starting any command', () => {
      for (const sub of subcommands) {
        const after = parseArgs([sub, '--help']);
        expect(after.caught?.code).toBe('commander.helpDisplayed');
        expect(after.caught?.exitCode).toBe(0);
        expect(after.stdout).toContain(`Usage: ${executableName} ${sub}`);
        expect(after.actionCalls).toBe(0);

        const before = parseArgs(['--help', sub]);
        expect(before.caught?.code).toBe('commander.helpDisplayed');
        expect(before.caught?.exitCode).toBe(0);
        expect(before.stdout).toContain(`Usage: ${executableName} [options] [command]`);
        expect(before.actionCalls).toBe(0);
      }
    });

    it('handles --version before and after every subcommand as global version without starting any command', () => {
      for (const sub of subcommands) {
        const before = parseArgs(['--version', sub]);
        expect(before.caught?.code).toBe('commander.version');
        expect(before.caught?.exitCode).toBe(0);
        expect(before.stdout.trim()).toBe('1.2.3');
        expect(before.stderr).toBe('');
        expect(before.actionCalls).toBe(0);

        const after = parseArgs([sub, '--version']);
        expect(after.caught?.code).toBe('commander.version');
        expect(after.caught?.exitCode).toBe(0);
        expect(after.stdout.trim()).toBe('1.2.3');
        expect(after.stderr).toBe('');
        expect(after.actionCalls).toBe(0);
      }
    });
  });
});
