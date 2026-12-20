import { createDatabase, loadRootEnv } from '@keyhold/db';
import { brand } from '@keyhold/brand';
import { createApp } from './app.js';

loadRootEnv();
const url = process.env.DATABASE_URL;
const secret = process.env.JWT_SECRET;
if (!url || !secret) throw new Error('Set DATABASE_URL and JWT_SECRET (see .env.example)');
const isProd = process.env.NODE_ENV === 'production';
if (isProd && secret === 'change-me-dev-only') throw new Error('Set a real JWT_SECRET in production');

const app = createApp({ db: createDatabase(url), jwtSecret: secret, devLogin: !isProd });
const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => console.log(`${brand.name} API on http://localhost:${port}`));
