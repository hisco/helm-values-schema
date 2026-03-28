export { parseValuesYaml, ParsedValueNode } from './parser/values-parser';
export { buildSchema, JSONSchema, SchemaBuilderOptions } from './schema/schema-builder';
export { loadFromUrl, loadFromFile, loadValues, LoadOptions } from './loader/values-loader';

import { parseValuesYaml } from './parser/values-parser';
import { buildSchema, JSONSchema, SchemaBuilderOptions } from './schema/schema-builder';
import { loadValues, LoadOptions } from './loader/values-loader';

export interface GenerateOptions extends SchemaBuilderOptions, LoadOptions {}

/**
 * Generate a JSON Schema from a values.yaml string content.
 */
export function generateSchema(content: string, options?: GenerateOptions): JSONSchema {
  const parsed = parseValuesYaml(content);
  return buildSchema(parsed, options);
}

/**
 * Generate a JSON Schema from a URL or file path.
 */
export async function generateSchemaFromSource(
  source: string,
  options?: GenerateOptions,
): Promise<JSONSchema> {
  const content = await loadValues(source, options);
  return generateSchema(content, options);
}
