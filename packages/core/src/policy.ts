import ipaddr from 'ipaddr.js';
import { SafePath } from './schemas.js';
export class PolicyError extends Error {}
export function parseTarget(input: string): URL {
  const url = new URL(input);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new PolicyError('Only credential-free HTTP(S) URLs are supported.');
  return url;
}
export function isPublicAddress(input: string): boolean {
  try { const address = ipaddr.process(input.replace(/^\[|\]$/g, '')); return address.range() === 'unicast'; } catch { return false; }
}
export function requirePublicEnforcement(input: string): never {
  parseTarget(input);
  throw new PolicyError('Public extraction disabled: verified network-level egress enforcement is not installed. Use --fixture for the owned local fixture.');
}
export function fixtureRequestAllowed(input: string, origin: string, method: string): boolean {
  try { const url = parseTarget(input); return url.origin === origin && ['GET', 'HEAD'].includes(method); } catch { return false; }
}
export function redactUrl(input: string): string {
  try { const url = new URL(input); url.username = ''; url.password = ''; url.hash = ''; for (const key of [...url.searchParams.keys()]) url.searchParams.set(key, '[redacted]'); return url.href; } catch { return '[invalid URL]'; }
}
export function safePath(input: string): string { return SafePath.parse(input); }
