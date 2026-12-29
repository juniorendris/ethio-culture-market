const { Pool } = require('pg');

let sharedPool = null;

function createPoolFromConfig(dbConfig) {
  return new Pool({
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    password: dbConfig.password,
    max: dbConfig.max,
    idleTimeoutMillis: dbConfig.idleTimeoutMillis,
    connectionTimeoutMillis: dbConfig.connectionTimeoutMillis,
  });
}

function initPool(dbConfig) {
  if (!sharedPool) {
    sharedPool = createPoolFromConfig(dbConfig);
  }
  return sharedPool;
}

function getPool() {
  if (!sharedPool) {
    throw new Error('Database pool has not been initialized');
  }
  return sharedPool;
}

async function query(text, params = []) {
  return getPool().query(text, params);
}

async function getClient() {
  return getPool().connect();
}

async function checkConnection() {
  await getPool().query('SELECT 1');
  return true;
}

async function closePool() {
  if (sharedPool) {
    const poolToClose = sharedPool;
    sharedPool = null;
    await poolToClose.end();
  }
}

function setPoolForTests(mockPool) {
  sharedPool = mockPool;
}

module.exports = {
  initPool,
  getPool,
  query,
  getClient,
  checkConnection,
  closePool,
  setPoolForTests,
};
