import Redis from 'ioredis'

let client: Redis | undefined

function getClient() {
  if (!client) {
    client = new Redis(process.env.CACHE_URL!, {
      maxRetriesPerRequest: 2,
    })
  }
  return client
}

export async function getJSON<T>(key: string): Promise<T | undefined> {
  const raw = await getClient().get(key)
  return raw ? (JSON.parse(raw) as T) : undefined
}

export async function setJSON(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  await getClient().set(key, JSON.stringify(value), 'EX', ttlSeconds)
}

export async function hIncrBy(
  key: string,
  field: string,
  amount: number,
  ttlSeconds: number,
): Promise<number> {
  const redis = getClient()
  const result = await redis.hincrby(key, field, amount)
  await redis.expire(key, ttlSeconds)
  return result
}

export async function hGetAll(key: string): Promise<Record<string, string>> {
  return getClient().hgetall(key)
}
