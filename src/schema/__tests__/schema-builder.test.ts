import { parseValuesYaml } from '../../parser/values-parser';
import { buildSchema, JSONSchema } from '../schema-builder';

describe('SchemaBuilder', () => {
  function generate(yaml: string, options?: any): JSONSchema {
    const parsed = parseValuesYaml(yaml);
    return buildSchema(parsed, options);
  }

  describe('basic schema generation', () => {
    it('should generate root object schema with $schema declaration', () => {
      const schema = generate('name: hello');
      expect(schema.$schema).toBe('http://json-schema.org/draft-07/schema#');
      expect(schema.type).toBe('object');
    });

    it('should omit $schema when includeSchemaDeclaration is false', () => {
      const schema = generate('name: hello', { includeSchemaDeclaration: false });
      expect(schema.$schema).toBeUndefined();
    });

    it('should include title and description when provided', () => {
      const schema = generate('name: hello', { title: 'My Chart', description: 'Values schema' });
      expect(schema.title).toBe('My Chart');
      expect(schema.description).toBe('Values schema');
    });
  });

  describe('type mapping', () => {
    it('should map string values to string type', () => {
      const schema = generate('name: "hello"');
      expect(schema.properties?.name?.type).toBe('string');
      expect(schema.properties?.name?.default).toBe('hello');
    });

    it('should map integer values to integer type', () => {
      const schema = generate('replicas: 3');
      expect(schema.properties?.replicas?.type).toBe('integer');
      expect(schema.properties?.replicas?.default).toBe(3);
    });

    it('should map float values to number type', () => {
      const schema = generate('ratio: 1.5');
      expect(schema.properties?.ratio?.type).toBe('number');
    });

    it('should map boolean values to boolean type', () => {
      const schema = generate('enabled: true');
      expect(schema.properties?.enabled?.type).toBe('boolean');
    });

    it('should map null values to permissive schema (no type)', () => {
      const schema = generate('value: null');
      expect(schema.properties?.value?.type).toBeUndefined();
    });

    it('should map empty object to object with additionalProperties', () => {
      const schema = generate('config: {}');
      expect(schema.properties?.config?.type).toBe('object');
      expect(schema.properties?.config?.additionalProperties).toBe(true);
    });

    it('should map empty array to array with permissive items', () => {
      const schema = generate('items: []');
      expect(schema.properties?.items?.type).toBe('array');
      expect(schema.properties?.items?.items).toEqual({});
    });
  });

  describe('nested objects', () => {
    it('should generate nested object properties', () => {
      const yaml = `
image:
  repository: nginx
  tag: "1.0"
`;
      const schema = generate(yaml);
      expect(schema.properties?.image?.type).toBe('object');
      expect(schema.properties?.image?.properties?.repository?.type).toBe('string');
      expect(schema.properties?.image?.properties?.tag?.type).toBe('string');
    });
  });

  describe('arrays with items', () => {
    it('should infer items schema from first array element', () => {
      const yaml = `
ports:
  - 80
  - 443
`;
      const schema = generate(yaml);
      expect(schema.properties?.ports?.type).toBe('array');
      expect(schema.properties?.ports?.items?.type).toBe('integer');
    });

    it('should handle array of objects', () => {
      const yaml = `
hosts:
  - name: foo
    port: 80
`;
      const schema = generate(yaml);
      const items = schema.properties?.hosts?.items;
      expect(items?.type).toBe('object');
      expect(items?.properties?.name?.type).toBe('string');
      expect(items?.properties?.port?.type).toBe('integer');
    });
  });

  describe('descriptions from helm-docs', () => {
    it('should include descriptions from # -- comments', () => {
      const yaml = `# -- Number of replicas
replicas: 3`;
      const schema = generate(yaml);
      expect(schema.properties?.replicas?.description).toBe('Number of replicas');
    });
  });

  describe('options', () => {
    it('should omit defaults when includeDefaults is false', () => {
      const schema = generate('replicas: 3', { includeDefaults: false });
      expect(schema.properties?.replicas?.default).toBeUndefined();
    });

    it('should mark required fields when markRequired is true', () => {
      const yaml = `
name: hello
value: null
`;
      const schema = generate(yaml, { markRequired: true });
      expect(schema.required).toContain('name');
      expect(schema.required).not.toContain('value');
    });
  });
});
