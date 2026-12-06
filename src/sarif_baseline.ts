import fs from 'node:fs';
import type { ApiChange, ApiDiffReport } from './diff.js';

export interface BaselineFile {
  version: 1;
  generatedAt: string;
  count: number;
  fingerprints: string[];
}

export function changeFingerprint(c: ApiChange): string {
  return `${c.level}::${c.code}::${c.endpoint}`;
}

export function saveBaseline(destPath: string, changes: ApiChange[]): BaselineFile {
  const fps = Array.from(new Set(changes.map(changeFingerprint))).sort();
  const payload: BaselineFile = {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: fps.length,
    fingerprints: fps,
  };
  fs.writeFileSync(destPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return payload;
}

export function loadBaseline(srcPath: string): Set<string> {
  const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8')) as BaselineFile;
  return new Set(Array.isArray(raw.fingerprints) ? raw.fingerprints : []);
}

export function filterReportWithBaseline(
  report: ApiDiffReport,
  baselineSet: Set<string>
): ApiDiffReport {
  const kept = report.changes.filter((c) => !baselineSet.has(changeFingerprint(c)));
  return {
    ...report,
    breakingCount: kept.filter((c) => c.level === 'breaking').length,
    nonBreakingCount: kept.filter((c) => c.level === 'non-breaking').length,
    changes: kept,
  };
}

export function renderSarifReport(report: ApiDiffReport, specUri = 'openapi.yaml'): string {
  return JSON.stringify(
    {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'apidiff',
              version: '0.2.0',
              informationUri: 'https://github.com/farryq/apidiff',
            },
          },
          results: report.changes.map((c) => ({
            ruleId: c.code,
            level: c.level === 'breaking' ? 'error' : 'note',
            message: { text: `[${c.endpoint}] ${c.message}` },
            locations: [{ physicalLocation: { artifactLocation: { uri: specUri }, region: { startLine: 1 } } }],
          })),
        },
      ],
    },
    null,
    2
  );
}
