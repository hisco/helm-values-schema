import { parseDocument, isMap, isSeq, isScalar, isPair, Pair, Scalar, YAMLMap, YAMLSeq, Document } from 'yaml';

/**
 * Represents a parsed value node from values.yaml
 */
export interface ParsedValueNode {
  /** The default value (null if explicitly null/~) */
  value: unknown;
  /** Inferred type */
  type: 'string' | 'integer' | 'number' | 'boolean' | 'null' | 'array' | 'object';
  /** helm-docs description extracted from # -- comments */
  description?: string;
  /** Child properties (for objects) */
  children?: Map<string, ParsedValueNode>;
  /** Array items sample (for arrays with content) */
  arrayItems?: ParsedValueNode[];
}

/**
 * Extracts helm-docs style comments (# -- description) from a YAML node's
 * preceding comments. Supports both the Pair's key commentBefore and
 * the value's own comment/commentBefore.
 */
function extractHelmDocFromComment(comment: string | null | undefined): string | undefined {
  if (!comment) return undefined;
  const lines = comment.split('\n');
  const helmDocLines: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('-- ')) {
      helmDocLines.push(trimmed.slice(3).trim());
    } else if (trimmed === '--') {
      helmDocLines.push('');
    }
  }
  if (helmDocLines.length > 0) {
    return helmDocLines.join(' ').trim();
  }
  return undefined;
}

function extractHelmDocsComment(pair: Pair): string | undefined {
  // Check key's commentBefore (most common for helm-docs)
  const key = pair.key as Scalar;
  const result = extractHelmDocFromComment(key?.commentBefore);
  if (result) return result;

  // Check value's commentBefore for scalar/seq values only.
  // For map values, commentBefore belongs to the first child inside the map,
  // not to the parent pair — that's handled in parseNode's firstChildPendingDesc logic.
  const val = pair.value;
  if (val && !isMap(val) && typeof val === 'object' && 'commentBefore' in val) {
    const valResult = extractHelmDocFromComment((val as any).commentBefore);
    if (valResult) return valResult;
  }

  return undefined;
}

/**
 * Infer the JSON Schema type from a scalar YAML value
 */
function inferScalarType(value: unknown): 'string' | 'integer' | 'number' | 'boolean' | 'null' {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? 'integer' : 'number';
  }
  return 'string';
}

/**
 * Parse a YAML AST node into a ParsedValueNode
 */
function parseNode(node: unknown, description?: string): ParsedValueNode {
  if (isMap(node)) {
    const children = new Map<string, ParsedValueNode>();
    // The yaml package may put a comment for the first child on the map's
    // own commentBefore. We need to pass it down to the first pair.
    const mapComment = (node as any).commentBefore;
    const firstChildPendingDesc = extractHelmDocFromComment(mapComment);

    for (let i = 0; i < node.items.length; i++) {
      const pair = node.items[i];
      if (!isPair(pair)) continue;
      const key = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
      let childDesc = extractHelmDocsComment(pair);
      // Apply pending description from map's commentBefore to first child
      if (i === 0 && !childDesc && firstChildPendingDesc) {
        childDesc = firstChildPendingDesc;
      }
      const child = parseNode(pair.value, childDesc);
      children.set(key, child);
    }
    return {
      value: {},
      type: 'object',
      description,
      children,
    };
  }

  if (isSeq(node)) {
    const arrayItems: ParsedValueNode[] = [];
    for (const item of node.items) {
      arrayItems.push(parseNode(item));
    }
    return {
      value: [],
      type: 'array',
      description,
      arrayItems,
    };
  }

  if (isScalar(node)) {
    const val = node.value;
    const type = inferScalarType(val);
    return { value: val, type, description };
  }

  // Fallback for null/undefined nodes
  return { value: null, type: 'null', description };
}

/**
 * Parse a values.yaml string into a tree of ParsedValueNodes.
 * Uses YAML AST parsing to preserve comments.
 */
export function parseValuesYaml(content: string): ParsedValueNode {
  const doc: Document = parseDocument(content);
  const root = doc.contents;

  if (!root || !isMap(root)) {
    // Empty or non-object root
    return {
      value: {},
      type: 'object',
      children: new Map(),
    };
  }

  return parseNode(root);
}
