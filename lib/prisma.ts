import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Cloudflare Workers cannot reuse a database connection between requests, so there one client is built per REQUEST
// and shared by every query in it (opening a new connection for each query cost seconds per page).
const onWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

// PRISMA_QUERY_LOG=1 prints every query with its duration, to find slow pages. Off by default.
const logQueries = process.env.PRISMA_QUERY_LOG === '1';

function create() {
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: onWorkers ? 3 : 5, ...(onWorkers ? { idleTimeoutMillis: 2000 } : {}) }),
    log: logQueries ? [{ emit: 'event', level: 'query' }, 'error'] : process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
  if (logQueries) {
    (client as any).$on('query', (e: { duration: number; query: string }) => console.log(`[sql ${e.duration}ms] ${e.query.replace(/\s+/g, ' ').slice(0, 110)}`));
  }

  // Speed: by default Prisma loads each level of an `include` with its own query, one after another, and every
  // query costs a network round trip to the hosted database. "join" fetches the whole tree in ONE query.
  // Applied to every read that asks for related rows, so pages do not need to remember it.
  const READS = new Set(['findMany', 'findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow']);
  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          const a = args as any;
          if (READS.has(operation) && a && (a.include || a.select) && a.relationLoadStrategy === undefined) {
            a.relationLoadStrategy = 'join';
          }
          return query(args);
        },
      },
    },
  });
}

const globalForPrisma = global as unknown as { prisma: ReturnType<typeof create> };

type Db = ReturnType<typeof create>;

// Keyed by the request's execution context, so a client is dropped together with its request.
const perRequest = new WeakMap<object, Db>();

function requestClient(): Db {
  let ctx: object;
  try {
    ctx = getCloudflareContext().ctx;
  } catch {
    return create(); // outside a request (should not happen while serving pages)
  }
  let db = perRequest.get(ctx);
  if (!db) perRequest.set(ctx, (db = create()));
  return db;
}

export const prisma: Db = onWorkers
  ? (new Proxy({} as Db, {
      get: (_t, prop) => {
        const db = requestClient() as any;
        const value = db[prop];
        return typeof value === 'function' ? value.bind(db) : value;
      },
    }) as Db)
  : globalForPrisma.prisma || create();

if (!onWorkers && process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
