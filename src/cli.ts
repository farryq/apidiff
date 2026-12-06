#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { buildDemoSpecs, diffOpenApiSpecs, loadSpecFile } from './diff.js';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';

const program = new Command();

program
  .name('apidiff')
  .description('1-second local OpenAPI 3.x breaking-change detector for YAML & JSON specs.')
  .version('0.1.0')
  .argument('[oldSpec]', 'Path to baseline OpenAPI YAML/JSON spec')
  .argument('[newSpec]', 'Path to updated OpenAPI YAML/JSON spec')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html', 'table')
  .option('-o, --out <path>', 'Write report to file')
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
      const rep = diffOpenApiSpecs(oldSpec, newSpec);
      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (fmt === 'json') output = JSON.stringify(rep, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(rep);
      else if (fmt === 'html') output = renderHtmlReport(rep);
      else output = renderTerminalReport(rep);

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (opts.failOnBreaking && rep.breakingCount > 0) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
