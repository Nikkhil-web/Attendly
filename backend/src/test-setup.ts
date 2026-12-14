import 'dotenv/config';

process.env.NODE_ENV = 'test';
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://attendly_test:attendly_test@localhost:5433/attendly_test?schema=public';
const database = new URL(testDatabaseUrl);
if (database.protocol !== 'postgresql:' || database.pathname.slice(1) !== 'attendly_test') {
  throw new Error('Tests must use a PostgreSQL database named attendly_test.');
}
process.env.DATABASE_URL = testDatabaseUrl;
