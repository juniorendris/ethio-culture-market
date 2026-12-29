const { loadConfig } = require('./src/config/env');

const config = loadConfig();

module.exports = {
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  dir: 'migrations',
  migrationsTable: 'pgmigrations',
};
