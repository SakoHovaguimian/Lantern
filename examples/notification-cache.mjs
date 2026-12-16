import { setTimeout as wait } from 'node:timers/promises'
import { Hono } from 'hono'
import { createLogger } from 'lantern-logger'
import { ContextLogResponseKey, honoLogger } from 'lantern-logger/hono'

// Only log payloads here because all the data belongs to this demo.
const logger = createLogger({ format: 'pretty', level: 'trace', payloads: true })
const cacheLog = logger.child({ service: 'NotificationCache' })
const cache = new Map()
const ttlSeconds = 180

const app = new Hono()
app.use('*', honoLogger(logger))

app.get('/api/notifications/:id', async c => {
    const key = `user:${c.req.param('id')}:notification-counts`

    // Simulate network and database latency without requiring external services.
    await wait(110)
    const entry = cache.get(key)
    const hit = entry && entry.expiresAt > Date.now()
    let counts

    if (hit) {
        counts = entry.value
        cacheLog.info(`GET · Cache hit\nKey: ${key}\nValue: ${JSON.stringify(counts)}`)
    } else {
        await wait(470)
        counts = { total_count: 8, read_count: 5, unread_count: 3 }
        cache.set(key, { value: counts, expiresAt: Date.now() + ttlSeconds * 1000 })
        cacheLog.info(`SET · Cache miss\nKey: ${key}\nValue: ${JSON.stringify(counts)}\nTTL: ${ttlSeconds}s`)
    }

    c.set(ContextLogResponseKey, counts)
    return c.json(counts)
})

await app.request('/api/notifications/demo')
await app.request('/api/notifications/demo')
