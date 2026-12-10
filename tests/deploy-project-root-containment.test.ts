import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  loadProjectConfig,
  resolveContainedProjectPath,
} from '../src/config/project.js';
import {
  GENERATED_WASM_ARTIFACT_PATH,
  resolveContainedDeployArtifactPath,
  resolveTestnetDeploymentPlan,
  runDeploymentPreflight,
  validateGeneratedWasmArtifact,
  WASM_MAGIC_HEADER,
} from '../src/deployment/project.js';
import { ValidationCliError } from '../src/errors/index.js';
import {
  createTempDirectoryFixture,
  withTempDirectory,
  writeGeneratedWasmArtifact,
} from './helpers/index.js';

const SECRET_SENTINEL =
  'SB7G7W7M7K7V7T7Q7P7N7M7L7K7J7H7G7F7D7C7B7A7Z7Y7X7W7V7U7T';

describe('SW-167: project-root containment for deploy configuration and artifacts', () => {
  describe('encoded traversal and path-boundary rejection', () => {
    const maliciousPaths = [
      '../stellarforge.config.json',
      '..\\stellarforge.config.json',
      '%2e%2e/stellarforge.config.json',
      '%2e%2e%2fstellarforge.config.json',
      '%252e%252e%252fstellarforge.config.json',
      'target/%2e%2e/%2e%2e/etc/passwd',
      'target/..%5c..%5csecret.wasm',
      '/etc/passwd',
      'target/wasm32v1-none/release/contract.wasm\0.txt',
      'target/wasm32v1-none/release/contract.wasm%00.txt',
      '',
    ];

    it.each(maliciousPaths)(
      'rejects traversal or unsafe relative target %j without leaking contents',
      (candidate) =>
        withTempDirectory((root) => {
          let thrown: unknown;
          try {
            resolveContainedProjectPath(
              root,
              candidate,
              'Path is outside the expected project workspace.',
            );
          } catch (error) {
            thrown = error;
          }
          expect(thrown).toBeInstanceOf(ValidationCliError);
          expect((thrown as Error).message).toBe(
            'Path is outside the expected project workspace.',
          );
          expect((thrown as Error).message).not.toContain(root);
        }),
    );

    it.each([
      '%2e%2e/outside.wasm',
      'target/%2e%2e/outside.wasm',
      '%252e%252e%252foutside.wasm',
      'target\\..\\..\\outside.wasm',
    ])(
      'rejects encoded traversal in deploy artifact resolution (%j)',
      (candidate) =>
        withTempDirectory((root) => {
          expect(() =>
            resolveContainedDeployArtifactPath(root, candidate),
          ).toThrow('outside the expected project workspace');
        }),
    );
  });

  describe('config file containment and type validation', () => {
    it('rejects a symlinked stellarforge.config.json pointing outside the project root without revealing secret contents', () =>
      withTempDirectory((root) => {
        const outside = createTempDirectoryFixture();
        try {
          const externalSecretConfig = join(outside.path, 'secret.json');
          writeFileSync(
            externalSecretConfig,
            JSON.stringify({
              version: 1,
              network: 'testnet',
              identity: SECRET_SENTINEL,
            }),
          );
          symlinkSync(
            externalSecretConfig,
            join(root, 'stellarforge.config.json'),
          );

          let thrown: unknown;
          try {
            loadProjectConfig(root);
          } catch (error) {
            thrown = error;
          }

          expect(thrown).toBeInstanceOf(ValidationCliError);
          const message = (thrown as Error).message;
          expect(message).toContain('not a symbolic link');
          expect(message).not.toContain(SECRET_SENTINEL);
          expect(message).not.toContain(outside.path);
        } finally {
          outside.cleanup();
        }
      }));

    it('rejects unexpected config file types such as a directory named stellarforge.config.json', () =>
      withTempDirectory((root) => {
        mkdirSync(join(root, 'stellarforge.config.json'));

        expect(() => loadProjectConfig(root)).toThrow(ValidationCliError);
        expect(() => loadProjectConfig(root)).toThrow(
          'must be a regular project file',
        );
      }));

    it('accepts a valid regular stellarforge.config.json inside the project root', () =>
      withTempDirectory((root) => {
        writeFileSync(
          join(root, 'stellarforge.config.json'),
          JSON.stringify({
            version: 1,
            network: 'testnet',
            identity: 'deployer',
          }),
        );

        expect(loadProjectConfig(root)).toEqual({
          version: 1,
          network: 'testnet',
          identity: 'deployer',
        });
      }));
  });

  describe('deploy manifest and artifact symlink escape containment', () => {
    it('rejects a symlinked Cargo.toml escaping the project root without leaking external paths', () =>
      withTempDirectory((root) => {
        const outside = createTempDirectoryFixture();
        try {
          const externalCargo = join(outside.path, 'Cargo.toml');
          writeFileSync(
            externalCargo,
            `[workspace]\n# ${SECRET_SENTINEL}\nmembers = []\n`,
          );
          symlinkSync(externalCargo, join(root, 'Cargo.toml'));
          writeGeneratedWasmArtifact(root);

          const preflight = runDeploymentPreflight({
            cwd: root,
            network: 'testnet',
            source: 'deployer',
          });
          expect(preflight.passed).toBe(false);
          const cargoCheck = preflight.checks.find(
            (c) => c.label === 'Cargo.toml workspace present',
          );
          expect(cargoCheck?.passed).toBe(false);
          expect(cargoCheck?.remediation).not.toContain(SECRET_SENTINEL);
          expect(cargoCheck?.remediation).not.toContain(outside.path);

          expect(() =>
            resolveTestnetDeploymentPlan({
              cwd: root,
              network: 'testnet',
              source: 'deployer',
            }),
          ).toThrow(ValidationCliError);
        } finally {
          outside.cleanup();
        }
      }));

    it('rejects a symlinked target ancestor directory escaping the project root', () =>
      withTempDirectory((root) => {
        const outside = createTempDirectoryFixture();
        try {
          writeFileSync(
            join(root, 'Cargo.toml'),
            '[workspace]\nmembers = []\n',
          );
          const externalRelease = join(
            outside.path,
            'wasm32v1-none',
            'release',
          );
          mkdirSync(externalRelease, { recursive: true });
          writeFileSync(
            join(externalRelease, 'stellarforge-starter-contract.wasm'),
            Buffer.concat([WASM_MAGIC_HEADER, Buffer.from(SECRET_SENTINEL)]),
          );
          symlinkSync(outside.path, join(root, 'target'));

          let thrown: unknown;
          try {
            validateGeneratedWasmArtifact(root);
          } catch (error) {
            thrown = error;
          }

          expect(thrown).toBeInstanceOf(ValidationCliError);
          const message = (thrown as Error).message;
          expect(message).toContain('outside the expected project workspace');
          expect(message).not.toContain(outside.path);
          expect(message).not.toContain(SECRET_SENTINEL);
        } finally {
          outside.cleanup();
        }
      }));

    it('rejects a symlinked leaf Wasm artifact escaping the project root', () =>
      withTempDirectory((root) => {
        const outside = createTempDirectoryFixture();
        try {
          const externalWasm = join(outside.path, 'escape.wasm');
          writeFileSync(externalWasm, WASM_MAGIC_HEADER);
          const artifactPath = join(root, GENERATED_WASM_ARTIFACT_PATH);
          mkdirSync(dirname(artifactPath), { recursive: true });
          symlinkSync(externalWasm, artifactPath);

          expect(() => validateGeneratedWasmArtifact(root)).toThrow(
            'not a symbolic link',
          );
        } finally {
          outside.cleanup();
        }
      }));

    it('accepts a regular Cargo.toml and Wasm artifact strictly inside the project root', () =>
      withTempDirectory((root) => {
        writeFileSync(join(root, 'Cargo.toml'), '[workspace]\nmembers = []\n');
        writeGeneratedWasmArtifact(root);

        expect(() => validateGeneratedWasmArtifact(root)).not.toThrow();
        const plan = resolveTestnetDeploymentPlan({
          cwd: root,
          network: 'testnet',
          source: 'deployer',
        });
        expect(plan).toHaveLength(1);
      }));
  });
});
