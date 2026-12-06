import type { ApiDiffReport } from './diff.js';

export function renderPrCommentMarkdown(report: ApiDiffReport): string {
  const statusBadge =
    report.breakingCount > 0
      ? `❌ **${report.breakingCount} Breaking Change(s)**`
      : '✅ **No Breaking Changes**';
  const rows = report.changes
    .map((c) => `| ${c.level === 'breaking' ? 'BREAKING' : 'non-breaking'} | \`${c.code}\` | \`${c.endpoint}\` | ${c.message} |`)
    .join('\n');

  return `<!-- apidiff-pr-summary -->
### 🔌 apidiff — OpenAPI Breaking-Change Summary (${report.oldVersion} → ${report.newVersion})

${statusBadge} · ${report.nonBreakingCount} non-breaking change(s)

<details>
<summary>View all ${report.changes.length} API change(s)</summary>

| Level | Code | Endpoint | Details |
| :--- | :--- | :--- | :--- |
${rows || '| - | - | - | No changes |'}

</details>
`;
}
