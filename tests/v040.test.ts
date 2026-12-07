import { describe, expect, it } from 'vitest';
import { diffOpenApiSpecs, parseSpec } from '../src/diff.js';

describe('apidiff v0.4.0 breaking-change rules', () => {
  it('flags enum-value-removed and response-status-removed', () => {
    const oldSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Orders, version: "1.0.0" }
paths:
  /v1/orders:
    post:
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                status: { type: string, enum: [draft, paid, refunded] }
      responses:
        "201": { description: created }
`);
    const newSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Orders, version: "1.1.0" }
paths:
  /v1/orders:
    post:
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                status: { type: string, enum: [draft, paid] }
      responses:
        "200": { description: ok }
`);
    const report = diffOpenApiSpecs(oldSpec, newSpec);
    expect(report.changes.some((c) => c.code === 'enum-value-removed')).toBe(true);
    expect(report.changes.some((c) => c.code === 'response-status-removed')).toBe(true);
  });
});
