import { createHash } from 'node:crypto';
import type { FindingRecord, ResourceRecord, Report, SiteProfileRecord } from '../../core/src/schemas.js';
import { viewerScript } from './viewer-client.js';
import { viewerStyle } from './viewer-style.js';

const hash = (text: string) => createHash('sha256').update(text).digest('base64');
const escapeJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** Self-contained offline control center. All captured data is inert JSON rendered with textContent; CSP forbids network, inline handlers and unhashed code. */
export function createViewer(data: { resources: ResourceRecord[]; findings: FindingRecord[]; report: Report; tokens?: { json: string; css: string } }, profile: SiteProfileRecord): string {
  const csp = `default-src 'none'; script-src 'sha256-${hash(viewerScript)}'; style-src 'sha256-${hash(viewerStyle)}'; img-src 'self'; connect-src 'none'; font-src 'self'; media-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'`;
  const payload = escapeJson({ profile, report: data.report, resources: data.resources, findings: data.findings, tokens: data.tokens ?? { json: '', css: '' } });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>Website Intelligence control center</title><style>${viewerStyle}</style></head><body><div class="app"><aside class="side"><div class="brand"><span class="mark"></span>Site Extract</div><div class="site"><div class="eyebrow">Captured site</div><div class="host" id="host"></div><div class="sstat" id="sstat"><i></i><span></span></div></div><nav class="tabs" id="tabs" aria-label="Sections"></nav><div class="sidefoot">An inventory of what a browser observed, not a mirror of the site. Works offline; nothing here contacts the network.</div></aside><div class="content"><main id="view"><noscript>This control center needs JavaScript (it runs only its own bundled code, offline). The same data is in site-profile.json, brief.md and manifest.json.</noscript></main><footer>Assets belong to their owners; see LEGAL-NOTICE.md. Use captures for reference and research, not for reproducing someone else's work.</footer></div></div><aside class="detail" id="detail" hidden aria-label="Details"></aside><div class="toast" id="toast" hidden role="status"></div><script type="application/json" id="data">${payload}</script><script>${viewerScript}</script></body></html>`;
}
