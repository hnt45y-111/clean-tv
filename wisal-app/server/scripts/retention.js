import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { runRetention } from '../src/retention.js';
const app = await buildApp(loadConfig({ rateLimit: false }));
console.log(await runRetention(app.ctx));
await app.close();
