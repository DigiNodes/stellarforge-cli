import type { Stats } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  readManifestSnapshot,
  type ManifestSnapshotFileSystem,
} from '../src/manifest-snapshot.js';

function fileStats(dev: number, ino: number): Stats {
  return {
    dev,
    ino,
    size: 12,
    mtimeMs: 100,
    ctimeMs: 100,
    isFile: () => true,
    isSymbolicLink: () => false,
  } as unknown as Stats;
}

describe('manifest snapshot file identity', () => {
  it('rejects a replacement when device identity is unavailable but inode differs', () => {
    const inspected = fileStats(0, 10);
    const opened = fileStats(0, 11);
    const fileSystem: ManifestSnapshotFileSystem = {
      lstat: () => inspected,
      open: () => 1,
      fstat: () => opened,
      read: () => {
        throw new Error('must not read a replacement file');
      },
      close: () => {},
    };

    expect(readManifestSnapshot('/workspace/package.json', fileSystem)).toEqual({
      status: 'unreadable',
    });
  });

  it('rejects a replacement when inode identity is unavailable but device differs', () => {
    const inspected = fileStats(10, 0);
    const opened = fileStats(11, 0);
    const fileSystem: ManifestSnapshotFileSystem = {
      lstat: () => inspected,
      open: () => 1,
      fstat: () => opened,
      read: () => {
        throw new Error('must not read a replacement file');
      },
      close: () => {},
    };

    expect(readManifestSnapshot('/workspace/package.json', fileSystem)).toEqual({
      status: 'unreadable',
    });
  });
});
