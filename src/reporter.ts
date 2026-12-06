import chalk from 'chalk';
import Table from 'cli-table3';
import type { ApiDiffReport } from './diff.js';

export function renderTerminalReport(rep: ApiDiffReport): string {
  const lines: string[] = [];
  lines.push(chalk.bold.cyan('\n  apidiff — OpenAPI 3.x Breaking-Change Audit\n'));
  lines.push(
    `  Spec Version : ${rep.oldVersion} → ${chalk.bold(rep.newVersion)} · ` +
      `${chalk.red.bold(`${rep.breakingCount} breaking`)} · ${chalk.green(`${rep.nonBreakingCount} non-breaking`)}\n`
  );
  if (rep.changes.length === 0) {
    lines.push(chalk.green('  ✓ No API contract changes detected.\n'));
    return lines.join('\n');
  }
  const table = new Table({
    head: ['Level', 'Code', 'Endpoint', 'Detail'],
    style: { head: ['cyan'] },
  });
  for (const c of rep.changes) {
    table.push([
      c.level === 'breaking' ? chalk.red.bold('BREAKING') : chalk.green('SAFE'),
      c.code,
      c.endpoint,
      c.message,
    ]);
  }
  lines.push(table.toString());
  return `${lines.join('\n')}\n`;
}

export function renderMarkdownReport(rep: ApiDiffReport): string {
  const rows = rep.changes.map((c) => `| **${c.level.toUpperCase()}** | \`${c.code}\` | \`${c.endpoint}\` | ${c.message} |`);
  return [
    '## apidiff OpenAPI Contract Report',
    '',
    `- **Version**: ${rep.oldVersion} → ${rep.newVersion}`,
    `- **Summary**: **${rep.breakingCount} breaking** · ${rep.nonBreakingCount} non-breaking`,
    '',
    '| Level | Code | Endpoint | Detail |',
    '| :---: | :--- | :--- | :--- |',
    ...(rows.length ? rows : ['| SAFE | — | — | No changes detected |']),
    '',
  ].join('\n');
}

export function renderHtmlReport(rep: ApiDiffReport): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = rep.changes
    .map(
      (c) =>
        `<tr><td class="${esc(c.level)}">${esc(c.level.toUpperCase())}</td><td><code>${esc(c.code)}</code></td><td><code>${esc(c.endpoint)}</code></td><td>${esc(c.message)}</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>apidiff Report</title><style>body{background:#0b1020;color:#e5e7eb;font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #1f2937;padding:.6rem;text-align:left}th{color:#38bdf8}.breaking{color:#f87171;font-weight:700}.non-breaking{color:#34d399}</style></head><body><h1>apidiff OpenAPI Report (${esc(rep.oldVersion)} &rarr; ${esc(rep.newVersion)})</h1><p>Breaking: <strong class="breaking">${rep.breakingCount}</strong> &middot; Non-breaking: <strong class="non-breaking">${rep.nonBreakingCount}</strong></p><table><thead><tr><th>Level</th><th>Code</th><th>Endpoint</th><th>Detail</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No changes.</td></tr>'}</tbody></table></body></html>`;
}
