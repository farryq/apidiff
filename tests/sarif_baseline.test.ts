import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildDemoSpecs,
  diffOpenApiSpecs,
  filterReportWithBaseline,
  loadBaseline,
  renderSarifReport,
  saveBaseline,
} from '../src/index.js';

describe('apidiff v0.2.0 SARIF & baseline', () => {
  it('emits valid SARIF 2.1.0 and filters baseline changes', () => {
    const { oldSpec, newSpec } = buildDemoSpecs();
    const rep = diffOpenApiSpecs(oldSpec, newSpec);
    const sarif = JSON.parse(renderSarifReport(rep));
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].tool.driver.name).toBe('apidiff');
    expect(sarif.runs[0].results.length).toBe(rep.changes.length);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apidiff-v2-'));
    const bl = path.join(tmp, 'baseline.json');
    saveBaseline(bl, rep.changes);
    const filtered = filterReportWithBaseline(rep, loadBaseline(bl));
    expect(filtered.breakingCount).toBe(0);
    expect(filtered.changes).toHaveLength(0);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
