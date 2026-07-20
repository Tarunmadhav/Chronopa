import { JSDOM } from 'jsify';
import DOMPurify from 'dompurify';

// Create a virtual window for DOMPurify
const window = new JSDOM('').window;
const purify = DOMPurify(window);

/**
 * Sanitize a string to prevent XSS by removing harmful HTML.
 * @param input The string to sanitize.
 * @returns The sanitized string.
 */
export function sanitize(input: string): string {
  if (typeof input !== 'string') {
    return input;
  }
  return purify.sanitize(input);
}