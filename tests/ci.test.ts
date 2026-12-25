import { describe, expect, it } from 'vitest';

interface FsSyncModule {
  readFileSync(path: URL, encoding: string): string;
}

async function readWorkflowFile(): Promise<string> {
  const fsSpecifier = 'node:fs';
  const fsModule = (await import(/* @vite-ignore */ fsSpecifier)) as FsSyncModule;
  const workflowUrl = new URL('../.github/workflows/ci.yml', import.meta.url);
  return fsModule.readFileSync(workflowUrl, 'utf8');
}

describe('GitHub Actions CI guardrail (.github/workflows/ci.yml)', () => {
  it('triggers on every push and pull_request without branch restrictions', async () => {
    const yaml = await readWorkflowFile();

    expect(yaml).toMatch(/^on:\s*$/m);
    expect(yaml).toMatch(/^\s+push:\s*$/m);
    expect(yaml).toMatch(/^\s+pull_request:\s*$/m);
    expect(yaml).not.toMatch(/^\s+branches:/m);
  });

  it('declares least-privilege read permissions and concurrency cancellation', async () => {
    const yaml = await readWorkflowFile();

    expect(yaml).toMatch(/^permissions:\s*$/m);
    expect(yaml).toMatch(/^\s+contents:\s*read\s*$/m);
    expect(yaml).toMatch(/^concurrency:\s*$/m);
    expect(yaml).toMatch(/^\s+cancel-in-progress:\s*true\s*$/m);
  });

  it('sets up Node 22 with npm caching and runs npm ci', async () => {
    const yaml = await readWorkflowFile();

    expect(yaml).toMatch(/uses:\s*actions\/checkout@v4/);
    expect(yaml).toMatch(/uses:\s*actions\/setup-node@v4/);
    expect(yaml).toMatch(/node-version:\s*22\b/);
    expect(yaml).toMatch(/cache:\s*['"]?npm['"]?/);
    expect(yaml).toMatch(/run:\s*npm ci\b/);
  });

  it('runs lint, unit tests, and production build in sequence', async () => {
    const yaml = await readWorkflowFile();

    const lintIdx = yaml.indexOf('run: npm run lint');
    const testIdx = yaml.indexOf('run: npm test');
    const buildIdx = yaml.indexOf('run: npm run build');

    expect(lintIdx).toBeGreaterThan(-1);
    expect(testIdx).toBeGreaterThan(lintIdx);
    expect(buildIdx).toBeGreaterThan(testIdx);
  });
});
