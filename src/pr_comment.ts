import type { ApiDiffReport } from './diff.js';

export type SemverBump = 'major' | 'minor' | 'patch' | 'none';

export interface SemverRecommendation {
  bump: SemverBump;
  breakingCount: number;
  nonBreakingCount: number;
  reason: string;
}

export function recommendSemverBump(report: ApiDiffReport): SemverRecommendation {
  if (report.breakingCount > 0) {
    return {
      bump: 'major',
      breakingCount: report.breakingCount,
      nonBreakingCount: report.nonBreakingCount,
      reason: `${report.breakingCount} breaking OpenAPI change(s) require a MAJOR version bump.`,
    };
  }
  if (report.nonBreakingCount > 0) {
    return {
      bump: 'minor',
      breakingCount: 0,
      nonBreakingCount: report.nonBreakingCount,
      reason: `${report.nonBreakingCount} additive/non-breaking change(s) fit a MINOR version bump.`,
    };
  }
  return {
    bump: 'none',
    breakingCount: 0,
    nonBreakingCount: 0,
    reason: 'No OpenAPI contract changes detected.',
  };
}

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
