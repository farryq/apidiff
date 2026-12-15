#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { buildDemoSpecs, diffOpenApiSpecs, loadSpecFile } from './diff.js';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';
import {
  filterReportWithBaseline,
  loadBaseline,
  renderSarifReport,
  saveBaseline,
} from './sarif_baseline.js';
import { recommendSemverBump, renderPrCommentMarkdown } from './pr_comment.js';

const program = new Command();

program
  .name('apidiff')
  .description('1-second local OpenAPI 3.x breaking-change detector for YAML & JSON specs.')
  .version('0.6.0')
  .argument('[oldSpec]', 'Path to baseline OpenAPI YAML/JSON spec')
  .argument('[newSpec]', 'Path to updated OpenAPI YAML/JSON spec')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html | sarif', 'table')
  .option('--comment', 'Emit collapsible GitHub PR comment Markdown summary', false)
  .option('--semver', 'Print recommended semver bump (major | minor | none) for CI release pipelines', false)
  .option('-o, --out <path>', 'Write report to file')
  .option('--save-baseline <path>', 'Save current changes as baseline JSON')
  .option('--baseline <path>', 'Filter out changes present in baseline JSON')
  .option('--fail-on-breaking', 'Exit with code 1 if any breaking change is detected', false)
  .option('--demo', 'Run with built-in demo OpenAPI specs', false)
  .action((oldPath: string | undefined, newPath: string | undefined, opts) => {
    try {
      const { oldSpec, newSpec } = opts.demo
        ? buildDemoSpecs()
        : (() => {
            if (!oldPath || !newPath) throw new Error('Provide <oldSpec> and <newSpec> paths, or pass --demo.');
            return { oldSpec: loadSpecFile(path.resolve(oldPath)), newSpec: loadSpecFile(path.resolve(newPath)) };
          })();
      let rep = diffOpenApiSpecs(oldSpec, newSpec);

      if (!opts.demo && opts.saveBaseline) {
        const saved = saveBaseline(path.resolve(String(opts.saveBaseline)), rep.changes);
        console.log(chalk.green(`✓ Baseline saved (${saved.count} change(s))`));
      }

      if (!opts.demo && opts.baseline && fs.existsSync(String(opts.baseline))) {
        rep = filterReportWithBaseline(rep, loadBaseline(String(opts.baseline)));
      }

      if (opts.semver) {
        const rec = recommendSemverBump(rep);
        console.log(rec.bump);
        return;
      }

      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (opts.comment) output = renderPrCommentMarkdown(rep);
      else if (fmt === 'json') output = JSON.stringify(rep, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(rep);
      else if (fmt === 'html') output = renderHtmlReport(rep);
      else if (fmt === 'sarif') output = renderSarifReport(rep, newPath ?? 'openapi.yaml');
      else output = renderTerminalReport(rep);

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (!opts.demo && opts.failOnBreaking && rep.breakingCount > 0) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
