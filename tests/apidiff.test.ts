import { describe, expect, it } from 'vitest';
import { buildDemoSpecs, diffOpenApiSpecs } from '../src/diff.js';
import { renderHtmlReport, renderMarkdownReport } from '../src/reporter.js';

describe('apidiff', () => {
  it('detects removed paths, newly required request fields, and response type breaks', () => {
    const { oldSpec, newSpec } = buildDemoSpecs();
    const rep = diffOpenApiSpecs(oldSpec, newSpec);
    expect(rep.breakingCount).toBe(3);
    expect(rep.nonBreakingCount).toBe(2);
    expect(rep.changes.some((c) => c.code === 'path-removed')).toBe(true);
    expect(rep.changes.some((c) => c.code === 'request-field-required')).toBe(true);
    expect(rep.changes.some((c) => c.code === 'response-type-changed')).toBe(true);
    expect(renderMarkdownReport(rep)).toContain('apidiff OpenAPI Contract Report');
    expect(renderHtmlReport(rep)).toContain('<!doctype html>');
  });
});
