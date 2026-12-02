'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const { analyze, buildReport } = require('./db-url-meta');

const secret = 'secret-value';
const simple = analyze(`postgresql://admin:${secret}@postgres:5432/appdb?schema=public`);
assert.strictEqual(simple.parseOk, true);
assert.strictEqual(simple.user, 'admin');
assert.strictEqual(simple.host, 'postgres');
assert.strictEqual(simple.port, '5432');
assert.strictEqual(simple.database, 'appdb');
assert.strictEqual(simple.passwordLength, secret.length);
assert.strictEqual(simple.needsEncoding, false);
assert.strictEqual(simple.atCount, 1);
assert.ok(!JSON.stringify(simple).includes(secret));

const ambiguous = analyze('postgresql://admin:p@ss@postgres:5432/appdb');
assert.ok(ambiguous.atCount > 1 || ambiguous.parseOk === false);
assert.ok(!JSON.stringify(ambiguous).includes('p@ss'));

const hashChar = analyze('postgresql://admin:sec#ret@postgres:5432/appdb');
assert.strictEqual(hashChar.hasHash, true);
assert.ok(hashChar.parseOk === false || hashChar.host !== 'postgres');

const encoded = analyze('postgresql://admin:p%40ss@postgres:5432/appdb');
assert.strictEqual(encoded.parseOk, true);
assert.strictEqual(encoded.needsEncoding, false);
assert.strictEqual(encoded.passwordLength, 4);
assert.ok(!JSON.stringify(encoded).includes('p@ss') && !JSON.stringify(encoded).includes('p%40ss'));

const report = buildReport({
  DATABASE_URL: `postgresql://admin:${secret}@postgres:5432/appdb`,
  POSTGRES_USER: 'admin',
  POSTGRES_PASSWORD: secret,
  POSTGRES_DB: 'appdb',
  FILE_DATABASE_URL: 'postgresql://postgres:other@localhost:5432/Camacon_db',
});
assert.strictEqual(report.comparison.passwordMatches, true);
assert.strictEqual(report.comparison.userMatches, true);
assert.strictEqual(report.comparison.databaseMatches, true);
assert.strictEqual(report.fileDiffersFromProcessEnv.user, true);
assert.strictEqual(report.fileDiffersFromProcessEnv.host, true);
assert.strictEqual(report.fileDiffersFromProcessEnv.password, true);
assert.ok(!JSON.stringify(report).includes(secret));
assert.ok(!JSON.stringify(report).includes('other'));

const mismatch = buildReport({
  DATABASE_URL: `postgresql://admin:${secret}@postgres:5432/appdb`,
  POSTGRES_USER: 'admin',
  POSTGRES_PASSWORD: 'different',
  POSTGRES_DB: 'appdb',
});
assert.strictEqual(mismatch.comparison.passwordMatches, false);

const cli = spawnSync(process.execPath, [path.join(__dirname, 'db-url-meta.js')], {
  env: Object.assign({}, process.env, {
    DATABASE_URL: `postgresql://admin:${secret}@postgres:5432/appdb`,
    POSTGRES_USER: 'admin',
    POSTGRES_PASSWORD: secret,
    POSTGRES_DB: 'appdb',
  }),
  encoding: 'utf8',
});
assert.strictEqual(cli.status, 0, cli.stderr);
assert.ok(!cli.stdout.includes(secret));
assert.strictEqual(JSON.parse(cli.stdout).comparison.passwordMatches, true);

console.log('db-url-meta: ok');
