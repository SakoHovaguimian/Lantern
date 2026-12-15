#!/usr/bin/env node
import { createLogger, log, logFormats } from '../index.js'

const iterations = 5000
const trials = 5

function measure(write: () => void) {

    const durations: number[] = []

    for (let run = 0; run <= trials; run++) {

        const start = performance.now()

        for (let index = 0; index < iterations; index++) {
            write()
        }

        const elapsed = performance.now() - start

        if (run > 0) {
            durations.push(elapsed)
        }

    }

    const median = durations.sort((a, b) => a - b)[Math.floor(trials / 2)]!
    return Math.round(median * 1000 / iterations * 100) / 100

}

const results = logFormats.map(format => {

    const logger = createLogger({
        format,
        width: 80,
        level: 'info',
        colors: true,
        write: () => {},
    })

    const fields = { order_id: 42, item_count: 3 }

    const request = {
        request_id: 'req_91',
        method: 'GET',
        route: '/orders/:id',
        status: 200,
        durationMs: 125,
    }

    const message = measure(() => logger.info('Order saved', fields))
    const http = measure(() => logger.request(request))
    const filtered = measure(() => logger.debug('Order saved', fields))

    return {
        Format: format,
        Message: message,
        HTTP: http,
        Filtered: filtered,
    }

})

log.table(results, { title: 'Median µs per call' })
log.raw(`${trials} runs × ${iterations} calls after warmup  ·  Node ${process.version}  ·  No terminal I/O`)
