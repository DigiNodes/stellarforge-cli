import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import type * as NodeFs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GENERATED_WASM_ARTIFACT_PATH,
  validateGeneratedWasmArtifact,
} from '../src/deployment/project.js';
import { ValidationCliError } from '../src/errors/errors.js';
import {
  withTempDirectory,
  writeGeneratedWasmArtifact,
} from './helpers/index.js';

const openHook = vi.hoisted(() => ({
  targetPath: '',
  replaceBeforeOpen: null as (() => void) | null,
  replaceAfterOpen: null as (() => void) | null,
}));

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof NodeFs>();
  return {
    ...actual,
    openSync: ((...args: Parameters<typeof actual.openSync>) => {
      const matchesTarget = resolve(String(args[0])) === openHook.targetPath;
      const beforeHook = openHook.replaceBeforeOpen;
      if (matchesTarget && beforeHook) {
        openHook.replaceBeforeOpen = null;
        beforeHook();
      }

      const descriptor = actual.openSync(...args);
      const afterHook = openHook.replaceAfterOpen;
      if (matchesTarget && afterHook) {
        openHook.replaceAfterOpen = null;
        afterHook();
      }
      return descriptor;
    }) as typeof actual.openSync,
  };
});

function artifactPath(root: string): string {
  return resolve(root, ...GENERATED_WASM_ARTIFACT_PATH.split('/'));
}

function prepareWorkspace(root: string): string {
  writeFileSync(join(root, 'Cargo.toml'), '[workspace]\nmembers = []\n');
  writeGeneratedWasmArtifact(root);
  return artifactPath(root);
}

afterEach(() => {
  openHook.replaceBeforeOpen = null;
  openHook.replaceAfterOpen = null;
  openHook.targetPath = '';
});

describe('deployment artifact descriptor binding', () => {
  it('rejects a same-size replacement made between lstat and open', () =>
    withTempDirectory((root) => {
      const path = prepareWorkspace(root);
      const originalBytes = readFileSync(path);
      const backup = join(dirname(path), 'original-artifact.wasm');
      const replacement = join(dirname(path), 'replacement-artifact.wasm');
      openHook.targetPath = path;
      openHook.replaceBeforeOpen = () => {
        writeFileSync(replacement, originalBytes);
        renameSync(path, backup);
        renameSync(replacement, path);
      };

      let caught: unknown;
      try {
        validateGeneratedWasmArtifact(root);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ValidationCliError);
      expect((caught as Error).message).toContain('changed during validation');
      expect((caught as Error).message).not.toContain(root);
    }));

  it('rejects a build input path replaced after its descriptor is opened', () =>
    withTempDirectory((root) => {
      prepareWorkspace(root);
      const path = join(root, 'Cargo.toml');
      const backup = join(root, 'Cargo.original.toml');
      const replacement = join(root, 'Cargo.replacement.toml');
      const originalBytes = readFileSync(path);
      openHook.targetPath = path;
      openHook.replaceAfterOpen = () => {
        writeFileSync(replacement, originalBytes);
        renameSync(path, backup);
        renameSync(replacement, path);
      };

      expect(() => validateGeneratedWasmArtifact(root)).toThrow(
        'Contract build inputs changed during freshness verification',
      );
    }));

  it('rejects a freshness sidecar path replaced after its descriptor is opened', () =>
    withTempDirectory((root) => {
      const artifact = prepareWorkspace(root);
      validateGeneratedWasmArtifact(root);

      const sidecar = `${artifact}.freshness.json`;
      const backup = `${sidecar}.original`;
      const replacement = `${sidecar}.replacement`;
      const originalBytes = readFileSync(sidecar);
      openHook.targetPath = sidecar;
      openHook.replaceAfterOpen = () => {
        writeFileSync(replacement, originalBytes);
        renameSync(sidecar, backup);
        renameSync(replacement, sidecar);
      };

      expect(() => validateGeneratedWasmArtifact(root)).toThrow(
        'generated Wasm freshness metadata is invalid',
      );
    }));
});
