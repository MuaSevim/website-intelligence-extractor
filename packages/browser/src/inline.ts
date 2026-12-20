import { createHash } from 'node:crypto';
import type { FindingRecord, ResourceRecord } from '../../core/src/schemas.js';

export interface InlineParsed { mime: string; body: Buffer }
/** Decode a data: URL without touching the network. Returns undefined for unparseable input and an empty body for `data:,`. */
export function parseDataUrl(url: string, maxBytes: number): InlineParsed | 'too-large' | undefined {
  const match = /^data:([^;,]*)((?:;[^;,]*)*),([\s\S]*)$/i.exec(url);
  if (!match) return undefined;
  const payload = match[3]!; const base64 = /;base64/i.test(match[2]!);
  if (payload.length > Math.ceil(maxBytes * 1.4) + 8) return 'too-large';
  try {
    const body = base64 ? Buffer.from(payload, 'base64') : Buffer.from(decodeURIComponent(payload), 'utf8');
    return body.length > maxBytes ? 'too-large' : { mime: (match[1] || 'text/plain').toLowerCase(), body };
  } catch { return undefined; }
}

interface Store { store(url: string, original: Buffer, mime: string): Promise<ResourceRecord | undefined>; warn(code: string, message: string): void }
/**
 * Inline (data:) images are decoded and stored like any other asset; their manifest URL becomes a compact
 * descriptor instead of the full base64 payload. Empty payloads (e.g. `<link rel=icon href="data:,">`) carry
 * no asset and are dropped. Returns the findings to keep.
 */
export async function storeInlineImages(findings: FindingRecord[], registry: Store, maxBytes: number): Promise<FindingRecord[]> {
  const kept: FindingRecord[] = [];
  for (const finding of findings) {
    if (finding.kind !== 'image' || !finding.url.toLowerCase().startsWith('data:')) { kept.push(finding); continue; }
    const parsed = parseDataUrl(finding.url, maxBytes);
    if (parsed && parsed !== 'too-large' && parsed.body.length === 0) continue;
    if (!parsed || parsed === 'too-large') {
      finding.url = parsed ? 'data:inline-too-large' : 'data:inline-unparseable';
      registry.warn('INLINE_ASSET_SKIPPED', parsed ? 'An inline (data:) image exceeded the per-file size limit and was not stored' : 'An inline (data:) image could not be decoded');
      kept.push(finding); continue;
    }
    const id = createHash('sha256').update(parsed.body).digest('hex').slice(0, 12);
    finding.url = `data:${parsed.mime};inline-${id}`;
    const resource = await registry.store(`inline:${id}`, parsed.body, parsed.mime);
    if (resource) finding.resourceId = resource.id;
    else registry.warn('ASSET_NOT_STORED', `Inline ${parsed.mime} image (${parsed.body.length} bytes) is not a supported image type`);
    kept.push(finding);
  }
  return kept;
}
