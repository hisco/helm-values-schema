import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

export interface LoadOptions {
  /** HTTP headers for authenticated requests */
  headers?: Record<string, string>;
  /** Request timeout in ms. Default: 30000 */
  timeout?: number;
}

/**
 * Load values.yaml content from a URL
 */
export async function loadFromUrl(url: string, options?: LoadOptions): Promise<string> {
  const timeout = options?.timeout ?? 30000;
  const headers = options?.headers ?? {};

  const response = await axios.get(url, {
    timeout,
    headers: {
      Accept: 'text/plain, application/x-yaml, */*',
      ...headers,
    },
    responseType: 'text',
  });

  return response.data;
}

/**
 * Load values.yaml content from a local file
 */
export function loadFromFile(filePath: string): string {
  const resolved = path.resolve(filePath);
  return fs.readFileSync(resolved, 'utf-8');
}

/**
 * Load values.yaml content from URL or file path.
 * Autodetects: if it starts with http(s):// it's a URL, otherwise a file path.
 */
export async function loadValues(source: string, options?: LoadOptions): Promise<string> {
  if (source.startsWith('http://') || source.startsWith('https://')) {
    return loadFromUrl(source, options);
  }
  return loadFromFile(source);
}
