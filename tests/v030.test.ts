import { describe, expect, it } from 'vitest';
import { buildDemoSpecs, diffOpenApiSpecs } from '../src/diff.js';
import { renderPrCommentMarkdown } from '../src/pr_comment.js';

describe('apidiff v0.3.0 PR comment', () => {
  it('renders collapsible GitHub PR breaking-change summary', () => {
    const { oldSpec, newSpec } = buildDemoSpecs();
    const md = renderPrCommentMarkdown(diffOpenApiSpecs(oldSpec, newSpec));
    expect(md).toContain('<!-- apidiff-pr-summary -->');
    expect(md).toContain('<details>');
  });
});
