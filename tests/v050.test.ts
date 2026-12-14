import { describe, expect, it } from 'vitest';
import { diffOpenApiSpecs, parseSpec } from '../src/diff.js';

describe('apidiff v0.5.0 rules', () => {
  it('flags response-field-became-optional and endpoint-deprecated', () => {
    const oldSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Billing, version: "1.0.0" }
paths:
  /v1/users:
    get:
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                required: [id, email]
                properties:
                  id: { type: string }
                  email: { type: string }
`);
    const newSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Billing, version: "1.1.0" }
paths:
  /v1/users:
    get:
      deprecated: true
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                required: [id]
                properties:
                  id: { type: string }
                  email: { type: string }
`);
    const rep = diffOpenApiSpecs(oldSpec, newSpec);
    expect(rep.changes.some((c) => c.code === 'response-field-became-optional')).toBe(true);
    expect(rep.changes.some((c) => c.code === 'endpoint-deprecated')).toBe(true);
  });
});
