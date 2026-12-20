import { loadRootEnv } from './env.js';
loadRootEnv();
import { createDatabase } from './client.js';
import { migrate } from './migrate.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL');
const db = createDatabase(url, { max: 1 });
const applied = await migrate(db.client);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
await db.close();
