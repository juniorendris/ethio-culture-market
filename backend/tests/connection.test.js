const db = require('../src/database/connection');

describe('Shared Database Pool (T-01)', () => {
  it('throws when getPool is called before initPool', async () => {
    await db.closePool();
    expect(() => db.getPool()).toThrow('Database pool has not been initialized');
  });

  it('initializes one shared pool and delegates query, getClient, checkConnection, closePool', async () => {
    const mockClient = { release: vi.fn() };
    const mockPool = {
      query: vi.fn().mockResolvedValue({ rows: [{ ok: 1 }] }),
      connect: vi.fn().mockResolvedValue(mockClient),
      end: vi.fn().mockResolvedValue(undefined),
    };

    db.setPoolForTests(mockPool);
    expect(db.getPool()).toBe(mockPool);
    await expect(db.query('SELECT $1::int', [1])).resolves.toEqual({ rows: [{ ok: 1 }] });
    await expect(db.getClient()).resolves.toBe(mockClient);
    await expect(db.checkConnection()).resolves.toBe(true);

    await db.closePool();
    expect(mockPool.end).toHaveBeenCalledTimes(1);
  });

  it('creates a pg.Pool via initPool and reuses the singleton', async () => {
    const pool = db.initPool({
      host: 'localhost',
      port: 5432,
      database: 'test_db',
      user: 'postgres',
      password: 'pw',
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 2000,
    });
    expect(db.initPool({})).toBe(pool);
    await db.closePool();
  });
});
