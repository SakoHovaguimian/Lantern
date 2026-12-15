import { setTimeout as pause } from 'node:timers/promises'
import { stripVTControlCharacters } from 'node:util'

import { createLogger, createStyle, type PrettyLoggerOptions } from '../index.js'

import { checkoutError, demoSource } from './checkout.js'
import * as honoReference from './honoReference.js'
import { mediaUpload } from './mediaUpload.js'

type Logger = ReturnType<typeof createLogger>

const orders = [
    { order_id: 42, status: 'new' },
    { order_id: 43, status: 'sent' },
]

const services = [
    {
        Service: 'PostgreSQL',
        State: 'Ready',
        Queries: 1280,
        P95: '42 ms',
    },
    {
        Service: 'Valkey',
        State: 'Ready',
        Queries: 704,
        P95: '3 ms',
    },
    {
        Service: 'Payments',
        State: 'Retrying',
        Queries: 28,
        P95: '730 ms',
    },
]

const order = {
    order_id: 42,
    customer: {
        email: 'demo@example.com',
        token: 'sample',
    },
    items: [
        { name: 'Notebook', quantity: 2 },
        { name: 'Pencil', quantity: 1 },
    ],
}

function compare(log: Logger) {

    log.info('Order saved', { order_id: 42, item_count: 3 })
    log.warn('Retrying', { attempt: 2, max_attempts: 3 })
    log.request({
        method: 'POST',
        route: '/api/orders',
        request_id: 'req_92',
        status: 201,
        durationMs: 730.5,
    })
    log.request({
        method: 'GET',
        route: '/api/payments',
        request_id: 'req_93',
        error_id: 'err_7',
        status: 503,
        durationMs: 1860,
    })
    log.table(orders)

}

function everyday(log: Logger) {

    log.title('Orders API')
    log.space()
    log.success('Listening on port 3000')
    log.child({ service: 'Orders' }).info('Order saved', { order_id: 42, item_count: 3 })
    log.warn('Retrying', { attempt: 2, max_attempts: 3 })
    log.space()

    log.request({
        method: 'GET',
        route: '/api/orders/:id',
        request_id: 'req_91',
        status: 200,
        durationMs: 42,
    })

    log.request({
        method: 'POST',
        route: '/api/orders',
        request_id: 'req_92',
        status: 201,
        durationMs: 730.5,
        requestBody: order,
    })

    log.request({
        method: 'GET',
        route: '/api/payments',
        request_id: 'req_93',
        status: 503,
        durationMs: 1860,
    })

    log.space()
    log.table(services, { title: 'Service health' })

}

function levels(log: Logger) {

    log.trace('Reading manifest')
    log.lazy('debug', () => 'Cache miss')
    log.lazy('debug', () => 'Cache miss')
    log.log('Preparing checkout')
    log.info('Order saved', { order_id: 42, item_count: 3 })
    log.success('Invoice sent')
    log.warn('Retrying', { attempt: 2, max_attempts: 3 })
    log.assert(false, 'Missing delivery address')
    log.error('Order expired')
    log.fatal('Worker stopped')

}

async function registry(log: Logger) {

    const media = log.child({ service: 'Media' })
    const storage = log.child({ service: 'Storage' })

    const first = { request_id: 'req_91', trace_id: 'tr_A', media_id: 42 }
    const second = { request_id: 'req_92', trace_id: 'tr_B', media_id: 43 }

    await media.withRegisteredChild(first, upload => {

        upload.info('Upload queued')
        // An independent callback owns the second upload. Expire it if the callback never arrives.
        media.registerChild(second, { ttlMs: 60_000 }).info('Upload queued')

        try {
            log.withContext({ worker: 'west' }, () => {
                storage.getChild('media_id', 43)?.success('Original stored')
            })
            media.getChild('request_id', 'req_92')?.success('Upload complete')
        } finally {
            media.removeChild('media_id', 43)
        }

        log.withContext({ worker: 'west' }, () => {
            storage.getChild('trace_id', 'tr_A')?.success('Original stored')
        })
        upload.success('Upload complete')

    })

}

function requests(log: Logger) {

    const timings = [0, 125, 499, 500, 1499, 1500, 2000, 4050]
    const statuses = [204, 200, 201, 302, 404, 429, 500, 503]

    for (const [index, status] of statuses.entries()) {

        log.request({
            request_id: `req_${index + 1}`,
            method: status === 201 ? 'POST' : 'GET',
            route: '/api/orders/:id',
            status,
            durationMs: timings[index]!,
            query: {
                page: 2,
            },
            requestBody: status === 201 ? order : undefined,
            responseBody: {
                status,
            },
        })

    }

}

function errors(log: Logger) {

    const cause = checkoutError(new Error('Database timed out'))
    const failure = checkoutError(new Error('Order creation failed', { cause }))

    Object.assign(failure, {
        code: 'DEMO_42',
        metadata: {
            order_id: 42,
        },
    })

    log.error('Checkout failed', failure)

    log.request({
        request_id: 'req_92',
        error_id: 'err_7',
        method: 'POST',
        route: '/api/orders',
        status: 500,
        durationMs: 1860,
        error: failure,
    })

    log.error('Batch failed', checkoutError(new AggregateError([cause, checkoutError(new Error('Connection closed'))], 'Two failures')))

}

function tables(log: Logger) {

    log.table(services, { title: 'Service health' })
    log.space()
    log.table(services, { title: 'Latency', columns: ['Service', 'P95'] })
    log.space()
    log.table(orders)
    log.space()
    log.table({ pending: 0, completed: 42 })
    log.space()

    log.table([
        { City: 'Zürich', Region: 'CH' },
        { City: '東京', Region: 'JP' },
        { City: 'São Paulo', Region: 'BR' },
    ])

    log.space()
    log.table(['North', 'East', 'South', 'West'])
    log.space()
    log.table([])

}

function headings(log: Logger) {

    log.banner('OBELISK', 'Orders API  ·  Development')
    log.space()
    log.title('Deployment')
    log.space()
    log.section('Services')
    log.keyValue({ PostgreSQL: 'Ready', Valkey: 'Connected' })
    log.space()
    log.divider('Checks')
    log.list(['Compile TypeScript', 'Apply migrations', 'Start server'], { ordered: true })
    log.space()
    log.box('Server ready', 'http://localhost:3000')
    log.space()
    log.divider()
    log.raw('Press Ctrl+C to stop')

}

function data(log: Logger) {

    log.tree(order)
    log.space()
    log.json(order)
    log.space()
    log.list(['Notebook', 'Pencil'])
    log.space()
    log.diff({ status: 'new', attempts: 0 }, { status: 'sent', attempts: 1 })
    log.space()
    log.info('Headers', { authorization: 'Bearer demo', cookie: 'demo' })

}

async function tasks(log: Logger, animate = false) {

    log.step('Reading configuration')
    log.timer('Loading settings').success('Settings loaded', 125)
    await log.measure('Preparing import', async () => orders)
    const progress = log.progress('Importing orders', 100)

    for (let completed = 0; completed < 100; completed += animate ? 5 : 25) {

        progress.update(completed)

        if (animate) {
            await pause(65)
        }

    }

    progress.success()

    const spinner = log.spinner('Updating search index')

    if (animate) {
        await pause(1100)
    }

    spinner.success('Search index ready')
    log.space()

    log.summary({
        Created: 98,
        Skipped: 2,
        Failed: 0,
    })

}

export async function liveTasks(options: PrettyLoggerOptions) {

    const logger = createLogger(options)
    await tasks(logger, true)
    await logger.flush()

}

const examples = {
    everyday,
    compare,
    levels,
    requests,
    context: mediaUpload,
    registry,
    errors,
    tables,
    headings,
    data,
    tasks,
}

export const sceneNames = Object.keys(examples) as (keyof typeof examples)[]

export async function preview(options: PrettyLoggerOptions, scene: string, traced = true) {

    const sections: { name: string, output: string, reads?: Record<string, unknown> }[] = []

    if (scene === 'compare') {

        const showColors = options.format !== 'plain' && createStyle({ colors: options.colors }).colors
        const mode = options.format === 'pretty' ? 'pretty' : 'compact'
        const originalOutput = honoReference[mode]
        const output = showColors ? originalOutput : stripVTControlCharacters(originalOutput)
        sections.push({ name: `Hono Template · December 14 · ${mode}`, output })

    }

    for (const name of sceneNames) {

        const selected = name === scene || (scene === 'all' && name !== 'compare')

        if (!selected) {
            continue
        }

        let output = ''
        let time = Date.parse('2026-12-15T16:15:48.986Z')

        const logger = createLogger({
            ...options,
            values: { ...options.values, source: demoSource },
            clock: () => new Date(time++),
            write: text => {
                output += text
            },
        })

        const reads = name === 'context' ? await examples.context(logger, traced) : await examples[name](logger)
        await logger.flush()
        sections.push({ name: name === 'compare' ? 'Obelisk Logger · Live preview' : name, output, reads: reads || undefined })

    }

    return sections

}
