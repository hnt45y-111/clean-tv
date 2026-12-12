import { loadConfig } from './config.js';
import { buildApp } from './app.js';
import { runRetention } from './retention.js';

const cfg = loadConfig();
const app = await buildApp(cfg);
setInterval(() => { try { runRetention(app.ctx); } catch (e) { console.error('retention', e); } }, 6 * 3600 * 1000).unref();
await app.listen({ port: cfg.port, host: '0.0.0.0' });
console.log(`وصال: الخادم يعمل على المنفذ ${cfg.port}`);
