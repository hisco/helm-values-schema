import { ParsedValueNode } from '../parser/values-parser';

/**
 * JSON Schema draft-07 types
 */
export interface JSONSchema {
  $schema?: string;
  type?: string | string[];
  properties?: Record<string, JSONSchema>;
  items?: JSONSchema;
  additionalProperties?: boolean | JSONSchema;
  description?: string;
  default?: unknown;
  required?: string[];
  title?: string;
  [key: string]: unknown;
}

export interface SchemaBuilderOptions {
  /** Include $schema declaration in root. Default: true */
  includeSchemaDeclaration?: boolean;
  /** Include default values in the schema. Default: true */
  includeDefaults?: boolean;
  /** Mark non-null fields as required. Default: false */
  markRequired?: boolean;
  /** Schema title */
  title?: string;
  /** Schema description */
  description?: string;
}

const DEFAULT_OPTIONS: Required<SchemaBuilderOptions> = {
  includeSchemaDeclaration: true,
  includeDefaults: true,
  markRequired: false,
  title: '',
  description: '',
};

/**
 * Build a JSON Schema from a ParsedValueNode tree
 */
export function buildSchema(root: ParsedValueNode, options?: SchemaBuilderOptions): JSONSchema {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const schema = nodeToSchema(root, opts);

  if (opts.includeSchemaDeclaration) {
    schema.$schema = 'http://json-schema.org/draft-07/schema#';
  }
  if (opts.title) {
    schema.title = opts.title;
  }
  if (opts.description) {
    schema.description = opts.description;
  }

  return schema;
}

function nodeToSchema(node: ParsedValueNode, opts: Required<SchemaBuilderOptions>): JSONSchema {
  const schema: JSONSchema = {};

  if (node.description) {
    schema.description = node.description;
  }

  switch (node.type) {
    case 'object':
      return buildObjectSchema(node, schema, opts);
    case 'array':
      return buildArraySchema(node, schema, opts);
    case 'null':
      // null values → permissive schema (any type allowed)
      // This is intentional: null defaults in Helm usually mean "user can set anything"
      if (node.description) {
        schema.description = node.description;
      }
      return schema;
    default:
      return buildScalarSchema(node, schema, opts);
  }
}

function buildObjectSchema(
  node: ParsedValueNode,
  schema: JSONSchema,
  opts: Required<SchemaBuilderOptions>,
): JSONSchema {
  schema.type = 'object';

  if (node.children && node.children.size > 0) {
    schema.properties = {};
    const requiredFields: string[] = [];

    for (const [key, child] of node.children) {
      schema.properties[key] = nodeToSchema(child, opts);

      if (opts.markRequired && child.type !== 'null') {
        requiredFields.push(key);
      }
    }

    if (requiredFields.length > 0) {
      schema.required = requiredFields;
    }
  } else {
    // Empty object {} → allow additional properties
    schema.additionalProperties = true;
  }

  return schema;
}

function buildArraySchema(
  node: ParsedValueNode,
  schema: JSONSchema,
  opts: Required<SchemaBuilderOptions>,
): JSONSchema {
  schema.type = 'array';

  if (node.arrayItems && node.arrayItems.length > 0) {
    // Infer items schema from the first element
    const firstItem = node.arrayItems[0];
    schema.items = nodeToSchema(firstItem, opts);
  } else {
    // Empty array → permissive items
    schema.items = {};
  }

  if (opts.includeDefaults && node.arrayItems && node.arrayItems.length > 0) {
    schema.default = buildDefaultValue(node);
  } else if (opts.includeDefaults) {
    schema.default = [];
  }

  return schema;
}

function buildScalarSchema(
  node: ParsedValueNode,
  schema: JSONSchema,
  opts: Required<SchemaBuilderOptions>,
): JSONSchema {
  schema.type = node.type;

  if (opts.includeDefaults && node.value !== null && node.value !== undefined) {
    schema.default = node.value;
  }

  return schema;
}

/**
 * Reconstruct a plain JS value from a ParsedValueNode tree (for defaults)
 */
function buildDefaultValue(node: ParsedValueNode): unknown {
  switch (node.type) {
    case 'object': {
      if (!node.children || node.children.size === 0) return {};
      const obj: Record<string, unknown> = {};
      for (const [key, child] of node.children) {
        obj[key] = buildDefaultValue(child);
      }
      return obj;
    }
    case 'array': {
      if (!node.arrayItems || node.arrayItems.length === 0) return [];
      return node.arrayItems.map(item => buildDefaultValue(item));
    }
    default:
      return node.value;
  }
}
