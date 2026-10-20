import { startFixture } from './server.js';
const fixture = await startFixture();
console.log(fixture.origin);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void fixture.close(); });
