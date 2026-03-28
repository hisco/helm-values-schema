import { parseValuesYaml, ParsedValueNode } from '../values-parser';

describe('ValuesParser', () => {
  describe('basic type inference', () => {
    it('should parse string values', () => {
      const result = parseValuesYaml('name: "hello"');
      expect(result.type).toBe('object');
      expect(result.children?.get('name')?.type).toBe('string');
      expect(result.children?.get('name')?.value).toBe('hello');
    });

    it('should parse integer values', () => {
      const result = parseValuesYaml('replicas: 3');
      expect(result.children?.get('replicas')?.type).toBe('integer');
      expect(result.children?.get('replicas')?.value).toBe(3);
    });

    it('should parse float values', () => {
      const result = parseValuesYaml('ratio: 1.5');
      expect(result.children?.get('ratio')?.type).toBe('number');
      expect(result.children?.get('ratio')?.value).toBe(1.5);
    });

    it('should parse boolean values', () => {
      const result = parseValuesYaml('enabled: true');
      expect(result.children?.get('enabled')?.type).toBe('boolean');
      expect(result.children?.get('enabled')?.value).toBe(true);
    });

    it('should parse null values', () => {
      const result = parseValuesYaml('value: null');
      expect(result.children?.get('value')?.type).toBe('null');
    });

    it('should parse tilde as null', () => {
      const result = parseValuesYaml('value: ~');
      expect(result.children?.get('value')?.type).toBe('null');
    });

    it('should parse empty string', () => {
      const result = parseValuesYaml('name: ""');
      expect(result.children?.get('name')?.type).toBe('string');
      expect(result.children?.get('name')?.value).toBe('');
    });
  });

  describe('nested objects', () => {
    it('should parse nested object structure', () => {
      const yaml = `
image:
  repository: nginx
  tag: "1.0"
  pullPolicy: IfNotPresent
`;
      const result = parseValuesYaml(yaml);
      const image = result.children?.get('image');
      expect(image?.type).toBe('object');
      expect(image?.children?.get('repository')?.value).toBe('nginx');
      expect(image?.children?.get('tag')?.value).toBe('1.0');
      expect(image?.children?.get('pullPolicy')?.value).toBe('IfNotPresent');
    });

    it('should parse deeply nested objects', () => {
      const yaml = `
a:
  b:
    c:
      d: value
`;
      const result = parseValuesYaml(yaml);
      const d = result.children?.get('a')?.children?.get('b')?.children?.get('c')?.children?.get('d');
      expect(d?.type).toBe('string');
      expect(d?.value).toBe('value');
    });
  });

  describe('arrays', () => {
    it('should parse empty arrays', () => {
      const result = parseValuesYaml('items: []');
      expect(result.children?.get('items')?.type).toBe('array');
      expect(result.children?.get('items')?.arrayItems).toEqual([]);
    });

    it('should parse arrays with scalar items', () => {
      const yaml = `
ports:
  - 80
  - 443
`;
      const result = parseValuesYaml(yaml);
      const ports = result.children?.get('ports');
      expect(ports?.type).toBe('array');
      expect(ports?.arrayItems?.length).toBe(2);
      expect(ports?.arrayItems?.[0]?.type).toBe('integer');
    });

    it('should parse arrays with object items', () => {
      const yaml = `
hosts:
  - name: foo
    port: 80
  - name: bar
    port: 443
`;
      const result = parseValuesYaml(yaml);
      const hosts = result.children?.get('hosts');
      expect(hosts?.type).toBe('array');
      expect(hosts?.arrayItems?.[0]?.type).toBe('object');
      expect(hosts?.arrayItems?.[0]?.children?.get('name')?.value).toBe('foo');
    });
  });

  describe('empty objects', () => {
    it('should parse empty object {}', () => {
      const result = parseValuesYaml('config: {}');
      const config = result.children?.get('config');
      expect(config?.type).toBe('object');
      expect(config?.children?.size).toBe(0);
    });
  });

  describe('helm-docs comments', () => {
    it('should extract # -- comments as descriptions', () => {
      const yaml = `# -- Number of replicas
replicas: 3`;
      const result = parseValuesYaml(yaml);
      expect(result.children?.get('replicas')?.description).toBe('Number of replicas');
    });

    it('should extract multi-line # -- comments', () => {
      const yaml = `# -- This is a long
# -- description that spans
# -- multiple lines
replicas: 3`;
      const result = parseValuesYaml(yaml);
      expect(result.children?.get('replicas')?.description).toBe(
        'This is a long description that spans multiple lines',
      );
    });

    it('should not extract ## comments (not helm-docs)', () => {
      const yaml = `## This is a regular comment
replicas: 3`;
      const result = parseValuesYaml(yaml);
      expect(result.children?.get('replicas')?.description).toBeUndefined();
    });

    it('should extract nested helm-docs comments', () => {
      const yaml = `
image:
  # -- Docker image repository
  repository: nginx
  # -- Image tag
  tag: "1.0"
`;
      const result = parseValuesYaml(yaml);
      const image = result.children?.get('image');
      expect(image?.children?.get('repository')?.description).toBe('Docker image repository');
      expect(image?.children?.get('tag')?.description).toBe('Image tag');
    });
  });

  describe('edge cases', () => {
    it('should handle empty input', () => {
      const result = parseValuesYaml('');
      expect(result.type).toBe('object');
    });

    it('should handle document with only comments', () => {
      const result = parseValuesYaml('# just a comment\n# another comment');
      expect(result.type).toBe('object');
    });
  });
});
