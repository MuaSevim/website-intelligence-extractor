import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { zipSync, unzipSync } from 'fflate';
import { Diagnostics, ExportManifest, jsonSchemas, type FindingRecord, type Report, type ResourceRecord, type PageRecord } from '../../core/src/schemas.js';
import { safePath, redactUrl } from '../../core/src/policy.js';
import { createViewer } from './viewer.js';
import { buildBrief, buildProfile } from './profile.js';
import { buildTokenFiles } from './design.js';
export async function prepareOutput(input: string): Promise<string> {
  const directory = resolve(input); await mkdir(resolve(directory, '..'), { recursive: true });
  // Exclusive directory creation rejects existing directories and symlink destinations.
  await mkdir(directory); await mkdir(join(directory, 'media/images'), { recursive: true }); return directory;
}
export async function exportCapture(directory: string, url: string, data: { resources: ResourceRecord[]; findings: FindingRecord[]; report: Report; pages?: PageRecord[]; viewport?: 'desktop' | 'mobile'; colorScheme?: 'light' | 'dark' }) {
  const capturedAt = new Date().toISOString();
  const profile = buildProfile({ url, capturedAt, ...data });
  const tokenFiles = buildTokenFiles(profile);
  const text = data.findings.filter(f => f.kind === 'copy').map(f => f.text).join('\n\n');
  const documents: Record<string, string> = {
    'index.html': createViewer({ ...data, tokens: tokenFiles }, profile),
    'site-profile.json': JSON.stringify(profile, null, 2),
    'brief.md': buildBrief(profile),
    'design-tokens.json': tokenFiles.json,
    'tokens.css': tokenFiles.css,
    'copy/text-flat.txt': text,
    'report.json': JSON.stringify(Diagnostics.parse(data.report), null, 2),
    'report.md': `# Extraction report\n\nStatus: ${data.report.status}\n\n${data.report.entries.map(e => `${e.code}: ${e.message}`).join('\n')}\n\nUnsupported: ${data.report.unsupported.join(', ')}\n`,
    'README.md': '# Website inventory\n\n- **index.html** — open this: the offline control center (overview, brand, content, media, navigation, coverage, explorer).\n- **design-tokens.json** and **tokens.css** — design tokens (colors, type, radii, shadows, breakpoints) inferred from the page, ready for design tools and code.\n- **site-profile.json** — everything in one structured file for AI and tools. Observed facts are separated from `basis: "inferred"` guesses; read `coverage` first.\n- **brief.md** — readable summary to paste into a document.\n- **manifest.json / report.json** — raw findings with provenance, and what was blocked or skipped.\n- **media/** — stored images, fonts and sanitized SVGs; **copy/** — extracted text.\n\nThis is an inventory of what a browser observed, not a runnable mirror. Raster/font files are byte originals; SVGs are sanitized derivatives with source hashes. Selectors ending in :observation(n) are traversal labels, not CSS selectors.',
    'LEGAL-NOTICE.md': '# Rights notice\n\nInspection does not grant permission to reuse or redistribute third-party assets. Preserve provenance and obtain necessary permissions. The tool license applies to the tool, not to observed site resources. Asset-license detection is not implemented; do not infer reuse rights from inclusion in this inventory.\n',
    'schemas.json': JSON.stringify(jsonSchemas(), null, 2)
  };
  if (data.pages) {
    documents['structure/pages.json'] = JSON.stringify(data.pages, null, 2);
    documents['structure/navigation.json'] = JSON.stringify(data.findings.filter(f => f.kind === 'link').flatMap(f => f.usages.map(usage => ({ from: usage.pageUrl, to: f.url, text: f.text }))), null, 2);
    documents['copy/global.json'] = JSON.stringify(data.findings.filter(f => f.kind === 'copy' && new Set(f.usages.map(u => u.pageUrl)).size > 1), null, 2);
  }
  documents['copy/hidden.json'] = JSON.stringify(data.findings.filter(f => f.kind === 'copy' && f.hidden), null, 2);
  documents['copy/consent-candidates.json'] = JSON.stringify(data.findings.filter(f => f.kind === 'copy' && f.consentCandidate), null, 2);
  const files = [...new Set([...data.resources.map(r => r.localPath), ...Object.keys(documents), 'manifest.json'])].sort();
  const manifest = ExportManifest.parse({ schemaVersion: '1.3.0', sourceUrl: redactUrl(url), capturedAt, resources: data.resources, findings: data.findings, ...(data.pages ? { pages: data.pages } : {}), files });
  documents['manifest.json'] = JSON.stringify(manifest, null, 2);
  if (Object.values(documents).reduce((sum, text) => sum + Buffer.byteLength(text), 0) + data.resources.reduce((sum, resource) => sum + resource.bytes, 0) > 20000000) throw new Error('Export byte budget exceeded');
  for (const [name, content] of Object.entries(documents)) { safePath(name); await mkdir(resolve(directory, name, '..'), { recursive: true }); await writeFile(join(directory, name), content, { flag: 'wx' }); }
  const members: Record<string, Uint8Array> = {}; let total = 0;
  for (const name of manifest.files) { safePath(name); const bytes = await readFile(join(directory, name)); total += bytes.length; if (total > 20000000) throw new Error('Export byte budget exceeded'); members[name] = bytes; }
  for (const resource of manifest.resources) { const bytes = members[resource.localPath]; if (!bytes || bytes.length !== resource.bytes || createHash('sha256').update(bytes).digest('hex') !== resource.sha256) throw new Error('Manifest asset integrity failure'); }
  for (const finding of manifest.findings) if ('resourceId' in finding && finding.resourceId && !manifest.resources.some(r => r.id === finding.resourceId)) throw new Error('Dangling resource reference');
  const zip = zipSync(members, { level: 6 }); const verified = unzipSync(zip);
  if (Object.keys(verified).length !== files.length || files.some(name => !verified[name] || !Buffer.from(verified[name]!).equals(Buffer.from(members[name]!)))) throw new Error('ZIP verification failed');
  const zipPath = `${directory}.zip`; await writeFile(zipPath, zip, { flag: 'wx' }); return { zipPath, manifest };
}
