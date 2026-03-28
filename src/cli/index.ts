#!/usr/bin/env node
import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import { generateSchema, generateSchemaFromSource } from '../index';

const program = new Command();

program
  .name('helm-values-schema')
  .description('Generate JSON Schema (draft-07) from Helm chart values.yaml')
  .version('1.0.0');

program
  .command('generate')
  .description('Generate a values.schema.json from a values.yaml source')
  .option('-u, --url <url>', 'URL to fetch values.yaml from')
  .option('-f, --file <path>', 'Local path to values.yaml')
  .option('-o, --output <path>', 'Output file path (default: stdout)')
  .option('--title <title>', 'Schema title')
  .option('--description <description>', 'Schema description')
  .option('--no-defaults', 'Omit default values from schema')
  .option('--required', 'Mark non-null fields as required', false)
  .option('--header <header...>', 'HTTP headers as key:value pairs')
  .option('--timeout <ms>', 'Request timeout in milliseconds', '30000')
  .action(async (opts) => {
    const spinner = ora();

    try {
      if (!opts.url && !opts.file) {
        console.error(chalk.red('Error: specify --url or --file'));
        process.exit(1);
      }

      const source = opts.url || opts.file;
      const headers: Record<string, string> = {};
      if (opts.header) {
        for (const h of opts.header) {
          const idx = h.indexOf(':');
          if (idx > 0) {
            headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
          }
        }
      }

      spinner.start(chalk.blue(`Loading values from ${source}...`));

      let schema;
      if (opts.url) {
        schema = await generateSchemaFromSource(opts.url, {
          title: opts.title,
          description: opts.description,
          includeDefaults: opts.defaults !== false,
          markRequired: opts.required,
          headers,
          timeout: parseInt(opts.timeout, 10),
        });
      } else {
        const content = fs.readFileSync(path.resolve(opts.file), 'utf-8');
        schema = generateSchema(content, {
          title: opts.title,
          description: opts.description,
          includeDefaults: opts.defaults !== false,
          markRequired: opts.required,
        });
      }

      spinner.succeed(chalk.green('Schema generated successfully'));

      const output = JSON.stringify(schema, null, 2);

      if (opts.output) {
        const outPath = path.resolve(opts.output);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, output + '\n');
        console.log(chalk.green(`Written to ${outPath}`));
      } else {
        console.log(output);
      }
    } catch (error: any) {
      spinner.fail(chalk.red('Failed to generate schema'));
      console.error(chalk.red(error.message));
      process.exit(1);
    }
  });

// Allow running without subcommand for convenience (defaults to generate)
if (process.argv.length === 2) {
  program.outputHelp();
  process.exit(0);
}

program.parse(process.argv);
