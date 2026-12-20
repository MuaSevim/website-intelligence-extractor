import { z } from 'zod';
import { Diagnostics, Finding, Resource, SafePath } from '../../core/src/schemas.js';

export const WorkerMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ready'), isolated: z.literal(true), protocol: z.literal(2) }),
  z.strictObject({ type: z.literal('request'), id: z.number().int().nonnegative().max(500), url: z.string().max(8192), method: z.enum(['GET', 'HEAD']) }),
  z.strictObject({ type: z.literal('asset'), path: SafePath, bytes: z.string().max(2000000) }),
  z.strictObject({ type: z.literal('result'), resources: z.array(Resource).max(500), findings: z.array(Finding).max(20000), report: Diagnostics }),
  z.strictObject({ type: z.literal('error'), message: z.string().max(4000) })
]);
export const HostMessage = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('start'), url: z.url(), viewport: z.enum(['desktop', 'mobile']).default('desktop'), colorScheme: z.enum(['light', 'dark']).default('light'), screenshot: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('response'), id: z.number().int().nonnegative(), status: z.number().int().min(100).max(599), headers: z.record(z.string(), z.string()), bytes: z.string().max(1400000) }),
  z.strictObject({ type: z.literal('error'), id: z.number().int().nonnegative(), message: z.string().max(1000) })
]);
export type CaptureResult = Extract<z.infer<typeof WorkerMessage>, { type: 'result' }>;

/** Bounded line framing: do not buffer unbounded stdout from a subprocess. */
export class JsonLines {
  private pending = '';
  private total = 0;
  constructor(private receive: (value: unknown) => void, private limit = 30000000) {}
  push(chunk: string) {
    this.total += Buffer.byteLength(chunk);
    if (this.total > this.limit) throw new Error('IPC total byte budget exceeded');
    this.pending += chunk;
    let end: number;
    while ((end = this.pending.indexOf('\n')) >= 0) {
      if (end > 20000000) throw new Error('IPC message byte budget exceeded');
      const line = this.pending.slice(0, end); this.pending = this.pending.slice(end + 1);
      if (line) this.receive(JSON.parse(line));
    }
    if (this.pending.length > 20000000) throw new Error('IPC message byte budget exceeded');
  }
}
