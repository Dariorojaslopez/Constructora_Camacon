'use strict';

const crypto = require('crypto');

const SPECIAL = /[:/?#[\]@!$&'()*+,;=% \\\s]/;

function sha256(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

function emptyReport(extra) {
  return Object.assign(
    {
      present: false,
      parseOk: false,
      passwordSha256: null,
    },
    extra || {},
  );
}

function analyze(raw) {
  if (raw == null || raw === '') return emptyReport();

  const original = String(raw);
  if (original.includes('\n') || original.includes('\r')) {
    return emptyReport({ present: true, parseOk: false, hasNewline: true });
  }

  const quoteWrapped = /^['"].*['"]$/.test(original.trim());
  const value = quoteWrapped ? original.trim().slice(1, -1) : original.trim();
  const atCount = (value.match(/@/g) || []).length;
  const hasHash = value.includes('#');

  let parsed;
  try {
    parsed = new URL(value);
  } catch (error) {
    return emptyReport({
      present: true,
      parseOk: false,
      atCount,
      quoteWrapped,
      hasHash,
      hasNewline: false,
    });
  }

  const scheme = parsed.protocol.replace(':', '');
  if (scheme !== 'postgresql' && scheme !== 'postgres') {
    return emptyReport({ present: true, parseOk: false, scheme, atCount, hasHash });
  }

  let pass = '';
  try {
    pass = decodeURIComponent(parsed.password || '');
  } catch (error) {
    return emptyReport({
      present: true,
      parseOk: false,
      atCount,
      hasHash,
      badPercentEncoding: true,
    });
  }

  const authority = value.match(/^postgres(?:ql)?:\/\/([^@/]*)@/i);
  let rawPass = '';
  if (authority) {
    const userinfo = authority[1];
    const idx = userinfo.indexOf(':');
    rawPass = idx >= 0 ? userinfo.slice(idx + 1) : '';
  }

  let decodedRaw = rawPass;
  let badPercentEncoding = false;
  try {
    decodedRaw = decodeURIComponent(rawPass);
  } catch (error) {
    badPercentEncoding = true;
    decodedRaw = rawPass;
  }

  const needsEncoding = !badPercentEncoding && SPECIAL.test(decodedRaw) && rawPass === decodedRaw;

  return {
    present: true,
    parseOk: parsed.hostname !== '' && atCount === 1 && !badPercentEncoding,
    scheme,
    user: decodeURIComponent(parsed.username || ''),
    host: parsed.hostname,
    port: parsed.port || '5432',
    database: decodeURIComponent((parsed.pathname || '').replace(/^\//, '').split('/')[0] || ''),
    passwordLength: pass.length,
    passwordEmpty: pass.length === 0,
    passwordSha256: sha256(pass),
    needsEncoding,
    atCount,
    quoteWrapped,
    hasEdgeWhitespace: pass !== pass.trim(),
    hasHash,
    hasNewline: false,
    badPercentEncoding,
  };
}

function compare(urlReport, postgresUser, postgresPassword, postgresDb) {
  const passwordProvided = postgresPassword != null;
  return {
    userMatches: urlReport.user === postgresUser,
    databaseMatches: urlReport.database === postgresDb,
    passwordProvided,
    postgresPasswordEmpty: passwordProvided && postgresPassword.length === 0,
    postgresPasswordLength: passwordProvided ? postgresPassword.length : null,
    passwordMatches: passwordProvided && urlReport.passwordSha256
      ? urlReport.passwordSha256 === sha256(postgresPassword)
      : false,
  };
}

function buildReport(env) {
  const databaseUrl = analyze(env.DATABASE_URL || '');
  const fileDatabaseUrl = env.FILE_DATABASE_URL
    ? analyze(env.FILE_DATABASE_URL)
    : emptyReport();
  const report = { databaseUrl, fileDatabaseUrl };

  if (databaseUrl.parseOk && env.POSTGRES_USER != null) {
    report.comparison = compare(
      databaseUrl,
      env.POSTGRES_USER,
      env.POSTGRES_PASSWORD == null ? null : env.POSTGRES_PASSWORD,
      env.POSTGRES_DB || '',
    );
  }

  if (databaseUrl.present && fileDatabaseUrl.present && databaseUrl.parseOk && fileDatabaseUrl.parseOk) {
    report.fileDiffersFromProcessEnv = {
      user: databaseUrl.user !== fileDatabaseUrl.user,
      host: databaseUrl.host !== fileDatabaseUrl.host,
      database: databaseUrl.database !== fileDatabaseUrl.database,
      password: databaseUrl.passwordSha256 !== fileDatabaseUrl.passwordSha256,
    };
  }

  return report;
}

module.exports = { analyze, compare, buildReport, sha256 };

if (require.main === module) {
  process.stdout.write(JSON.stringify(buildReport(process.env)));
}
