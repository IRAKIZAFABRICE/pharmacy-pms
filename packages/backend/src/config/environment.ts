import path from 'path';
import dotenv from 'dotenv';

const backendEnvPath = path.resolve(__dirname, '../../.env');
const backendEnv = dotenv.config({ path: backendEnvPath });

if (process.env.NODE_ENV === 'development' && backendEnv.parsed?.DATABASE_URL) {
  process.env.DATABASE_URL = backendEnv.parsed.DATABASE_URL;
}
