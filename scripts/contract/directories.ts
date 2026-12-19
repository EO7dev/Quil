import * as fs from 'node:fs';

export function assertContractDirectory(): void {
  if (!fs.lstatSync('docs').isDirectory() || !fs.lstatSync('docs/contract').isDirectory() ||
      !fs.lstatSync('docs/contract/annotations').isDirectory() || !fs.lstatSync('docs/ARCHITECTURE.md').isFile()) {
    throw new Error('Invalid contract directory or architecture file');
  }
  for (const entry of fs.readdirSync('docs/contract', { recursive: true, withFileTypes: true })) {
    if (!entry.isDirectory() && !entry.isFile()) throw new Error('Contract paths must be regular files or directories');
  }
}
