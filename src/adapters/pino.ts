import { createLogger, type LogThreshold, type PrettyLoggerOptions } from '../index.js'

const levels = new Map<number, Exclude<LogThreshold, 'silent'>>([
    [10, 'trace'],
    [20, 'debug'],
    [30, 'info'],
    [40, 'warn'],
    [50, 'error'],
    [60, 'fatal'],
])

const payloadKeys = ['body', 'query', 'requestBody', 'responseBody', 'payload']

// **************************************
// MARK: - PINO LEVEL
// **************************************

function pinoLevel(value: unknown) {

    if (typeof value === 'number') {
        return levels.get(value) ?? 'info'
    }

    if (typeof value === 'string') {

        const label = value.toLowerCase()

        for (const [number, name] of levels) {

            if (label === name || label === String(number)) {
                return name
            }

        }

    }

    return 'info'

}

// **************************************
// MARK: - READ JSON OBJECT
// **************************************

function isRecord(input: unknown): input is Record<string, unknown> {
    return input !== null && typeof input === 'object' && !Array.isArray(input)
}

// **************************************
// MARK: - PINO ERROR
// **************************************

function pinoError(input: unknown): unknown {

    if (!isRecord(input) || typeof input.message !== 'string') {
        return input
    }

    const error = new Error(input.message)
    error.name = typeof input.type === 'string' ? input.type : 'Error'
    error.stack = typeof input.stack === 'string' ? input.stack : ''

    for (const key of ['code', 'statusCode', 'metadata', 'cause', 'errors'] as const) {

        if (Object.hasOwn(input, key)) {
            Object.defineProperty(error, key, { value: input[key] })
        }

    }

    return error

}

// **************************************
// MARK: - CREATE PINO PRINTER
// **************************************

export function createPinoPrinter(options: PrettyLoggerOptions = {}) {

    const redact = [...options.values?.redact ?? [], 'headers']
    let timestamp: Date | undefined

    if (!options.payloads) {
        redact.push(...payloadKeys)
    }

    // Stack locations from a pipe must never trigger local source reads.
    const logger = createLogger({
        ...options,
        level: options.level ?? 'trace',
        clock: () => timestamp ?? options.clock?.() ?? new Date(),
        values: {
            ...options.values,
            codeFrame: false,
            redact,
        },
    })

    function print(line: string): void {

        timestamp = undefined
        let record: unknown

        try {
            record = JSON.parse(line)
        } catch {
            // Accept interleaved startup messages and other plain text.
        }

        if (Array.isArray(record)) {

            logger.info(record)
            return

        }

        if (!isRecord(record)) {

            logger.raw(line)
            return

        }

        const { level, time, msg, req, reqId, res, err, responseTime, ...fields } = record
        const date = typeof time === 'number' || typeof time === 'string' ? new Date(time) : undefined

        if (date && Number.isFinite(date.getTime())) {
            timestamp = date
        }

        const message = typeof msg === 'string' ? msg : ''
        const error = pinoError(err)
        const request = isRecord(req) ? req : {}
        const response = isRecord(res) ? res : {}
        const id = request.id ?? fields.request_id ?? reqId
        const request_id = typeof id === 'number' || typeof id === 'string' ? String(id) : ''
        const { method, url } = request
        const status = response.statusCode

        if (msg !== undefined && typeof msg !== 'string') {
            fields.msg = msg
        }

        if (typeof method === 'string' && typeof url === 'string' && typeof status === 'number') {

            // The HTTP summary owns the ID, including when the input ID was numeric.
            delete fields.request_id

            if (message && message !== 'request completed' && message !== 'request errored') {
                fields.msg = message
            }

            logger.child(fields).request({
                method,
                route: url,
                status,
                request_id,
                durationMs: typeof responseTime === 'number' ? responseTime : NaN,
                query: request.query,
                requestBody: request.body,
                responseBody: response.body,
                error,
            })

            return

        }

        if (request_id) {
            fields.request_id = request_id
        }

        if (typeof method === 'string' && typeof url === 'string') {
            fields.req = { method, route: url.split('?')[0] }
        }

        if (typeof status === 'number') {
            fields.res = { statusCode: status }
        }

        const severity = pinoLevel(level)
        const data = Object.keys(fields).length ? fields : undefined
        logger[severity](message, data, error)

    }

    function flush(): Promise<void> {
        return logger.flush()
    }

    return { print, flush }

}
