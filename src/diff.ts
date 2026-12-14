import fs from 'node:fs';
import YAML from 'yaml';

export type ChangeLevel = 'breaking' | 'non-breaking';

export interface ApiChange {
  level: ChangeLevel;
  code: string;
  endpoint: string;
  message: string;
}

export interface ApiDiffReport {
  oldVersion: string;
  newVersion: string;
  breakingCount: number;
  nonBreakingCount: number;
  changes: ApiChange[];
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);

type Obj = Record<string, unknown>;

function asObj(v: unknown): Obj {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {};
}

function asStrArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

export function parseSpec(content: string): Obj {
  const parsed = YAML.parse(content);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('OpenAPI spec must be a valid YAML/JSON object.');
  }
  return parsed as Obj;
}

export function loadSpecFile(filePath: string): Obj {
  return parseSpec(fs.readFileSync(filePath, 'utf8'));
}

function getRequestBodySchema(op: Obj): Obj {
  const rb = asObj(op.requestBody);
  const content = asObj(rb.content);
  const json = asObj(content['application/json']);
  return asObj(json.schema);
}

function getResponse200Schema(op: Obj): Obj {
  const responses = asObj(op.responses);
  const ok = asObj(responses['200'] ?? responses['201']);
  const content = asObj(ok.content);
  const json = asObj(content['application/json']);
  return asObj(json.schema);
}

export function diffOpenApiSpecs(oldSpec: Obj, newSpec: Obj): ApiDiffReport {
  const changes: ApiChange[] = [];
  const oldPaths = asObj(oldSpec.paths);
  const newPaths = asObj(newSpec.paths);

  for (const [p, oldItemRaw] of Object.entries(oldPaths)) {
    if (!(p in newPaths)) {
      changes.push({ level: 'breaking', code: 'path-removed', endpoint: p, message: `Endpoint path "${p}" was removed.` });
      continue;
    }
    const oldItem = asObj(oldItemRaw);
    const newItem = asObj(newPaths[p]);

    for (const [method, oldOpRaw] of Object.entries(oldItem)) {
      const m = method.toLowerCase();
      if (!HTTP_METHODS.has(m)) continue;
      const ep = `${m.toUpperCase()} ${p}`;
      if (!(method in newItem) && !(m in newItem)) {
        changes.push({ level: 'breaking', code: 'method-removed', endpoint: ep, message: `HTTP method ${m.toUpperCase()} removed from "${p}".` });
        continue;
      }
      const oldOp = asObj(oldOpRaw);
      const newOp = asObj(newItem[method] ?? newItem[m]);

      // Check newly required query/path/header parameters
      const oldParams = new Map<string, Obj>();
      for (const pr of Array.isArray(oldOp.parameters) ? oldOp.parameters : []) {
        const po = asObj(pr);
        if (po.name) oldParams.set(`${po.in}:${po.name}`, po);
      }
      for (const pr of Array.isArray(newOp.parameters) ? newOp.parameters : []) {
        const po = asObj(pr);
        const key = `${po.in}:${po.name}`;
        const prev = oldParams.get(key);
        if (po.required === true && (!prev || prev.required !== true)) {
          changes.push({
            level: 'breaking',
            code: 'param-became-required',
            endpoint: ep,
            message: `Parameter "${po.name}" (${po.in}) became required.`,
          });
        }
      }

      // Check newly required request body fields & type changes
      const oldReqSchema = getRequestBodySchema(oldOp);
      const newReqSchema = getRequestBodySchema(newOp);
      const oldReqRequired = new Set(asStrArray(oldReqSchema.required));
      for (const reqField of asStrArray(newReqSchema.required)) {
        if (!oldReqRequired.has(reqField)) {
          changes.push({
            level: 'breaking',
            code: 'request-field-required',
            endpoint: ep,
            message: `Request body field "${reqField}" became required.`,
          });
        }
      }
      const oldReqProps = asObj(oldReqSchema.properties);
      const newReqProps = asObj(newReqSchema.properties);
      for (const [fname, fraw] of Object.entries(oldReqProps)) {
        if (fname in newReqProps) {
          const ot = asObj(fraw).type;
          const nt = asObj(newReqProps[fname]).type;
          if (ot && nt && ot !== nt) {
            changes.push({
              level: 'breaking',
              code: 'request-type-changed',
              endpoint: ep,
              message: `Request field "${fname}" type changed from "${ot}" to "${nt}".`,
            });
          }
          const oldEnum = asStrArray(asObj(fraw).enum);
          const newEnum = new Set(asStrArray(asObj(newReqProps[fname]).enum));
          if (oldEnum.length > 0 && newEnum.size > 0) {
            for (const ev of oldEnum) {
              if (!newEnum.has(ev)) {
                changes.push({
                  level: 'breaking',
                  code: 'enum-value-removed',
                  endpoint: ep,
                  message: `Request field "${fname}" removed enum value "${ev}".`,
                });
              }
            }
          }
        }
      }

      // Check newly deprecated endpoint
      if (newOp.deprecated === true && oldOp.deprecated !== true) {
        changes.push({
          level: 'non-breaking',
          code: 'endpoint-deprecated',
          endpoint: ep,
          message: `Endpoint "${ep}" was marked deprecated.`,
        });
      }

      // Check response required fields removed from required list
      const oldResRequired = new Set(asStrArray(getResponse200Schema(oldOp).required));
      const newResRequired = new Set(asStrArray(getResponse200Schema(newOp).required));
      for (const rf of oldResRequired) {
        if (!newResRequired.has(rf)) {
          changes.push({
            level: 'breaking',
            code: 'response-field-became-optional',
            endpoint: ep,
            message: `Response field "${rf}" is no longer guaranteed required.`,
          });
        }
      }

      // Check removed 2xx response status codes
      const oldResponses = asObj(oldOp.responses);
      const newResponses = asObj(newOp.responses);
      for (const status of Object.keys(oldResponses)) {
        if (/^2\d\d$/.test(status) && !(status in newResponses)) {
          changes.push({
            level: 'breaking',
            code: 'response-status-removed',
            endpoint: ep,
            message: `Success response status "${status}" was removed.`,
          });
        }
      }

      // Check removed response properties or type changes
      const oldResProps = asObj(getResponse200Schema(oldOp).properties);
      const newResProps = asObj(getResponse200Schema(newOp).properties);
      for (const [fname, fraw] of Object.entries(oldResProps)) {
        if (!(fname in newResProps)) {
          changes.push({
            level: 'breaking',
            code: 'response-field-removed',
            endpoint: ep,
            message: `Response field "${fname}" was removed.`,
          });
        } else {
          const ot = asObj(fraw).type;
          const nt = asObj(newResProps[fname]).type;
          if (ot && nt && ot !== nt) {
            changes.push({
              level: 'breaking',
              code: 'response-type-changed',
              endpoint: ep,
              message: `Response field "${fname}" type changed from "${ot}" to "${nt}".`,
            });
          }
        }
      }
      for (const fname of Object.keys(newResProps)) {
        if (!(fname in oldResProps)) {
          changes.push({
            level: 'non-breaking',
            code: 'response-field-added',
            endpoint: ep,
            message: `Response field "${fname}" added.`,
          });
        }
      }
    }
  }

  for (const p of Object.keys(newPaths)) {
    if (!(p in oldPaths)) {
      changes.push({ level: 'non-breaking', code: 'path-added', endpoint: p, message: `New endpoint "${p}" added.` });
    }
  }

  const breakingCount = changes.filter((c) => c.level === 'breaking').length;
  const nonBreakingCount = changes.length - breakingCount;
  return {
    oldVersion: String(asObj(oldSpec.info).version ?? 'unknown'),
    newVersion: String(asObj(newSpec.info).version ?? 'unknown'),
    breakingCount,
    nonBreakingCount,
    changes,
  };
}

export function buildDemoSpecs(): { oldSpec: Obj; newSpec: Obj } {
  const oldSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Billing API, version: "1.0.0" }
paths:
  /v1/invoices:
    get:
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  id: { type: string }
                  amount_cents: { type: integer }
    post:
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [customer_id]
              properties:
                customer_id: { type: string }
                currency: { type: string }
  /v1/legacy-export:
    get:
      responses: { "200": { description: ok } }
`);
  const newSpec = parseSpec(`
openapi: "3.1.0"
info: { title: Billing API, version: "1.1.0" }
paths:
  /v1/invoices:
    get:
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  id: { type: string }
                  amount_cents: { type: string }
                  tax_cents: { type: integer }
    post:
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [customer_id, tax_id]
              properties:
                customer_id: { type: string }
                tax_id: { type: string }
  /v1/webhooks:
    post:
      responses: { "201": { description: created } }
`);
  return { oldSpec, newSpec };
}
