const db = require('../src/database/connection');

describe('Database Connection Pool (T-01)', () => {
  afterEach(async () => {
    db.setPoolForTests(null);
  });

  it('throws when getPool is called before initialization', () => {
    db.setPoolForTests(null);
    expect(() => db.getPool()).toThrow(/not been initialized/);
  });

  it('creates one shared pool per process and delegates query/getClient/checkConnection', async () => {
    const mockClient = { release: vi.fn() };
    const mockPool = {
      query: vi.fn().mockResolvedValue({ rows: [{ ok: 1 }] }),
      connect: vi.fn().mockResolvedValue(mockClient),
      end: vi.fn().mockResolvedValue(undefined),
    };

    db.setPoolForTests(mockPool);
    expect(db.getPool()).toBe(mockPool);
    expect(db.initPool({})).toBe(mockPool);

    await db.query('SELECT $1::int', [1]);
    expect(mockPool.query).toHaveBeenCalledWith('SELECT $1::int', [1]);

    const client = await db.getClient();
    expect(client).toBe(mockClient);

    const healthy = await db.checkConnection();
    expect(healthy).toBe(true);
    expect(mockPool.query).toHaveBeenCalledWith('SELECT 1');

    await db.closePool();
    expect(mockPool.end).toHaveBeenCalledTimes(1);
    expect(() => db.getPool()).toThrow(/not been initialized/);
  });

  it('initPool creates a pg Pool when none is set and closePool is safe when empty', async () => {
    await db.closePool();
    const pool = db.initPool({
      host: 'localhost',
      port: 5432,
      database: 'ethio_test',
      user: 'postgres',
      password: 'secret',
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 2000,
    });
    expect(pool).toBeDefined();
    expect(db.getPool()).toBe(pool);
    await db.closePool();
  });
});
