import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createDeployCommand } from '../src/commands/deploy.js';
import {
  formatDeploymentArgumentPlan,
  GENERATED_WASM_ARTIFACT_PATH,
  inspectTestnetDeploymentPlan,
  resolveTestnetDeploymentPlan,
} from '../src/deployment/project.js';
import { ValidationCliError } from '../src/errors/index.js';
import {
  createCapturedTerminalOutput,
  withTempDirectory,
  writeGeneratedWasmArtifact,
} from './helpers/index.js';

const STELLAR_EXECUTABLE =
  process.platform === 'win32' ? 'stellar.exe' : 'stellar';

const RAW_SECRET_STRKEY =
  'SB7G7W7M7K7V7T7Q7P7N7M7L7K7J7H7G7F7D7C7B7A7Z7Y7X7W7V7U7T';
const RAW_PUBLIC_STRKEY =
  'GB7G7W7M7K7V7T7Q7P7N7M7L7K7J7H7G7F7D7C7B7A7Z7Y7X7W7V7U7T';

function writeCargoWorkspace(root: string): void {
  writeFileSync(join(root, 'Cargo.toml'), '[workspace]\nmembers = []\n');
  writeGeneratedWasmArtifact(root);
}

describe('Stellar deploy argument plan', () => {
  it('locks the exact executable and argument order', () =>
    withTempDirectory((root) => {
      writeCargoWorkspace(root);

      expect(
        resolveTestnetDeploymentPlan({
          cwd: root,
          network: 'testnet',
          source: 'deployer',
        }),
      ).toEqual([
        {
          label: 'stellar:deploy',
          command: STELLAR_EXECUTABLE,
          args: [
            'contract',
            'deploy',
            '--wasm',
            GENERATED_WASM_ARTIFACT_PATH,
            '--source-account',
            'deployer',
            '--network',
            'testnet',
          ],
          cwd: root,
        },
      ]);
    }));

  it('keeps the source alias and network as separate argv entries', () =>
    withTempDirectory((root) => {
      writeCargoWorkspace(root);

      const [spec] = resolveTestnetDeploymentPlan({
        cwd: root,
        network: 'testnet',
        source: 'team-deployer',
      });
      const args = spec?.args ?? [];

      expect(args).toEqual([
        'contract',
        'deploy',
        '--wasm',
        GENERATED_WASM_ARTIFACT_PATH,
        '--source-account',
        'team-deployer',
        '--network',
        'testnet',
      ]);
      expect(args[5]).toBe('team-deployer');
      expect(args[7]).toBe('testnet');
      for (const arg of args) {
        expect(arg).not.toMatch(/\s/);
      }
    }));

  it('rejects a non-Testnet network before building any argument plan', () =>
    withTempDirectory((root) => {
      writeCargoWorkspace(root);

      expect(() =>
        resolveTestnetDeploymentPlan({
          cwd: root,
          network: 'mainnet',
          source: 'deployer',
        }),
      ).toThrow(ValidationCliError);
      expect(() =>
        resolveTestnetDeploymentPlan({
          cwd: root,
          network: 'futurenet',
          source: 'deployer',
        }),
      ).toThrow('only the explicit `--network testnet`');
    }));

  describe('SW-168: dry-run argument-plan conformance', () => {
    it('returns a deterministic, frozen, ordered Testnet plan across repeated calls', () =>
      withTempDirectory((root) => {
        writeCargoWorkspace(root);

        const first = inspectTestnetDeploymentPlan({
          cwd: root,
          network: 'testnet',
          source: 'release-deployer',
        });
        const second = inspectTestnetDeploymentPlan({
          cwd: root,
          network: 'testnet',
          source: 'release-deployer',
        });

        expect(first).toEqual({
          label: 'stellar:deploy',
          command: STELLAR_EXECUTABLE,
          args: [
            'contract',
            'deploy',
            '--wasm',
            GENERATED_WASM_ARTIFACT_PATH,
            '--source-account',
            'release-deployer',
            '--network',
            'testnet',
          ],
          network: 'testnet',
          source: 'release-deployer',
          artifactPath: GENERATED_WASM_ARTIFACT_PATH,
          dryRun: true,
        });
        expect(second).toEqual(first);
        expect(Object.isFrozen(first)).toBe(true);
        expect(Object.isFrozen(first.args)).toBe(true);
        expect(formatDeploymentArgumentPlan(first)).toBe(
          `${STELLAR_EXECUTABLE} contract deploy --wasm ${GENERATED_WASM_ARTIFACT_PATH} --source-account release-deployer --network testnet`,
        );
      }));

    it('runs all normal validation before producing a dry-run plan', () =>
      withTempDirectory((root) => {
        // Missing Cargo.toml and Wasm artifact
        expect(() =>
          inspectTestnetDeploymentPlan({
            cwd: root,
            network: 'testnet',
            source: 'deployer',
          }),
        ).toThrow(ValidationCliError);

        // Cargo.toml present but Wasm artifact missing
        writeFileSync(join(root, 'Cargo.toml'), '[workspace]\nmembers = []\n');
        expect(() =>
          inspectTestnetDeploymentPlan({
            cwd: root,
            network: 'testnet',
            source: 'deployer',
          }),
        ).toThrow(ValidationCliError);

        // Full workspace, but invalid network or raw StrKey source
        writeGeneratedWasmArtifact(root);
        expect(() =>
          inspectTestnetDeploymentPlan({
            cwd: root,
            network: 'mainnet',
            source: 'deployer',
          }),
        ).toThrow(ValidationCliError);
        expect(() =>
          inspectTestnetDeploymentPlan({
            cwd: root,
            network: 'testnet',
            source: RAW_SECRET_STRKEY,
          }),
        ).toThrow(ValidationCliError);
        expect(() =>
          inspectTestnetDeploymentPlan({
            cwd: root,
            network: 'testnet',
            source: RAW_PUBLIC_STRKEY,
          }),
        ).toThrow(ValidationCliError);
      }));

    it('keeps secrets and private identity material absent from dry-run plan output', () =>
      withTempDirectory((root) => {
        writeCargoWorkspace(root);

        const plan = inspectTestnetDeploymentPlan({
          cwd: root,
          network: 'testnet',
          source: 'ci-deployer',
        });
        const serialized = JSON.stringify(plan);
        const formatted = formatDeploymentArgumentPlan(plan);

        for (const text of [serialized, formatted]) {
          expect(text).not.toMatch(/\bS[A-Z2-7]{55}\b/);
          expect(text).not.toMatch(/\bG[A-Z2-7]{55}\b/);
          expect(text).not.toContain('secret');
          expect(text).not.toContain('private');
          expect(text).not.toContain(root);
        }
      }));

    it('prints the deterministic argument plan with --dry-run and never spawns Stellar CLI', async () => {
      await withTempDirectory(async (root) => {
        writeCargoWorkspace(root);
        const captured = createCapturedTerminalOutput();
        const spawnSpy = vi.fn();

        const command = createDeployCommand({
          cwd: () => root,
          output: captured.output,
          spawnProcess: spawnSpy,
        });

        await command.parseAsync([
          'node',
          'deploy',
          '--network',
          'testnet',
          '--source',
          'deployer',
          '--dry-run',
        ]);

        expect(spawnSpy).not.toHaveBeenCalled();
        const stdout = captured.stdoutText();
        expect(stdout).toContain(
          `Dry-run deployment plan: ${STELLAR_EXECUTABLE} contract deploy --wasm ${GENERATED_WASM_ARTIFACT_PATH} --source-account deployer --network testnet`,
        );
        expect(stdout).toContain(
          'Dry-run only. No Stellar CLI process was started.',
        );
        expect(stdout).not.toContain(
          'Deploying smart contract to Stellar Testnet.',
        );
        expect(captured.stderrText()).toBe('');
      });
    });

    it('fails --dry-run locally when validation fails without spawning Stellar CLI', async () => {
      await withTempDirectory(async (root) => {
        writeCargoWorkspace(root);
        const captured = createCapturedTerminalOutput();
        const spawnSpy = vi.fn();

        const command = createDeployCommand({
          cwd: () => root,
          output: captured.output,
          spawnProcess: spawnSpy,
        });

        await expect(
          command.parseAsync([
            'node',
            'deploy',
            '--network',
            'mainnet',
            '--source',
            'deployer',
            '--dry-run',
          ]),
        ).rejects.toThrow(ValidationCliError);

        expect(spawnSpy).not.toHaveBeenCalled();
        expect(captured.stdoutText()).not.toContain('Dry-run deployment plan:');
      });
    });
  });
});
