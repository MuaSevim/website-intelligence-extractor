import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { zipSync, unzipSync } from 'fflate';
import { Diagnostics, ExportManifest, jsonSchemas, type FindingRecord, type Report, type ResourceRecord } from '../../core/src/schemas.js';
import { safePath, redactUrl } from '../../core/src/policy.js';
export async function prepareOutput(input: string): Promise<string> {
  const directory = resolve(input); await mkdir(resolve(directory, '..'), { recursive: true });
  // Exclusive directory creation rejects existing directories and symlink destinations.
  await mkdir(directory); await mkdir(join(directory, 'media/images'), { recursive: true }); return directory;
}
export async function exportCapture(directory: string, url: string, data: { resources: ResourceRecord[]; findings: FindingRecord[]; report: Report }) {
  const text = data.findings.filter(f => f.kind === 'copy').map(f => f.text).join('\n\n');
  const documents: Record<string, string> = {
    'copy/text-flat.txt': text,
    'report.json': JSON.stringify(Diagnostics.parse(data.report), null, 2),
    'report.md': `# Extraction report\n\nStatus: ${data.report.status}\n\n${data.report.entries.map(e => `${e.code}: ${e.message}`).join('\n')}\n\nUnsupported: ${data.report.unsupported.join(', ')}\n`,
    'README.md': '# Asset inventory\n\nOwned local fixture capture. PNG/font originals, sanitized passive SVG, visible copy, styles and metadata. Read report.json for gaps. SVG originals are not exported; source hashes identify transformations. This is not a runnable site mirror. Selectors ending in :observation(n) are traversal labels, not executable CSS selectors.\n',
    'LEGAL-NOTICE.md': '# Rights notice\n\nInspection does not grant permission to reuse or redistribute third-party assets. Preserve provenance and obtain necessary permissions. This capture uses self-authored local fixtures.\n',
    'schemas.json': JSON.stringify(jsonSchemas(), null, 2)
  };
  const files = [...new Set([...data.resources.map(r => r.localPath), ...Object.keys(documents), 'manifest.json'])].sort();
  const manifest = ExportManifest.parse({ schemaVersion: '1.1.0', sourceUrl: redactUrl(url), capturedAt: new Date().toISOString(), resources: data.resources, findings: data.findings, files });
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
