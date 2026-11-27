// Test-only placeholders. Unit tests never open a DB connection (mysql2 pools connect lazily).
process.env.NODE_ENV = 'test';
process.env.DB_HOST ??= '127.0.0.1';
process.env.DB_USER ??= 'test';
process.env.DB_PASSWORD ??= 'test';
process.env.DB_NAME ??= 'cogent_test';
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-0123456789';
