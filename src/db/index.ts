import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { config } from 'dotenv';

config({ path: '.env' });

// Create a database connection pool to handle parallel visitor requests efficiently
const pool = new Pool({
  connectionString: process.env.DATABASE_URL!
});

export const db = drizzle(pool, { schema });
export { pool };
