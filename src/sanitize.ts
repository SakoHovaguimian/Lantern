import { cleanText, isSecretField, redacted } from './logText.js'
import type { LogError } from './models/logError.js'
import type { LogSource } from './models/logSource.js'
import type { LogValueOptions } from './models/logValueOptions.js'

export { cleanText } from './logText.js'
export type { LogValueOptions } from './models/logValueOptions.js'

const errorRecords = new WeakSet<LogError>()
const stackGetter = Object.getOwnPropertyDescriptor(new Error(), 'stack')?.get
const mapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')?.get
const setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')?.get
const omitted = '[…]'

// **************************************
// MARK: - IDENTIFY SANITIZED ERRORS
// **************************************

export function isSanitizedError(value: unknown): value is LogError {
    return errorRecords.has(value as LogError)
}

// **************************************
// MARK: - READ DATA PROPERTIES
// **************************************

function propertyValue(
    value: object,
    key: string
): unknown {

    const property = Object.getOwnPropertyDescriptor(value, key)
    return property?.value

}

// **************************************
// MARK: - BOUND CONFIGURED LIMITS
// **************************************

function limit(
    requested: number | undefined,
    fallback: number,
    maximum: number
): number {

    if (requested === undefined || !Number.isFinite(requested)) {
        return fallback
    }

    return Math.min(maximum, Math.max(0, Math.floor(requested)))

}

// **************************************
// MARK: - SANITIZE ONE ARGUMENT
// **************************************

export function sanitize(
    value: unknown,
    options: LogValueOptions = {},
    source?: LogSource
): unknown {

    const maxDepth = limit(options.maxDepth, 6, 20)
    const maxItems = limit(options.maxArrayLength, 30, 500)
    const maxFields = limit(options.maxFields, 50, 500)
    const maxString = limit(options.maxStringLength, 1024, 65536)
    const maxFrames = limit(options.maxFrames, 5, 50)
    const excluded = ['node_modules/', 'node:internal', ...options.excludeFrames ?? []]
    const ancestors = new Set<object>()

    const paths = (options.redact ?? []).map(path => path
        .toLowerCase()
        .replace(/\[(\d+|\*)\]/g, '.$1')
        .split('.')
    )

    // Repeated references can expand exponentially beneath independent depth and width limits.
    let remainingNodes = 1000
    let remainingText = 65536

    function isRedacted(
        path: string[],
        key: string
    ): boolean {

        if (isSecretField(key)) {
            return true
        }

        if (!paths.length) {
            return false
        }

        const current = [...path, key.toLowerCase()]

        const matches = paths.some(pattern => {

            if (pattern.length === 1) {
                return pattern[0] === '*' || pattern[0] === current.at(-1)
            }

            const exact = pattern.length === current.length && pattern.every((part, index) => part === '*' || part === current[index])
            return exact

        })

        return matches

    }

    function text(input: string): string {

        const length = Math.min(maxString, remainingText)

        if (length <= 0) {
            return maxString === 0 ? '' : omitted
        }

        const cleaned = cleanText(input.slice(0, length + 1024))
        const truncated = cleaned.length > length || input.length > length + 1024
        const result = truncated ? cleaned.slice(0, length - 1) + '…' : cleaned
        remainingText -= result.length

        return result

    }

    function field(
        input: unknown,
        path: string[],
        key: string
    ): unknown {

        if (isRedacted(path, key)) {

            remainingNodes--
            return redacted

        }

        return visit(input, [...path, key.toLowerCase()])

    }

    function array(
        input: unknown[] | Set<unknown>,
        path: string[]
    ): unknown[] {

        const items: unknown[] = []
        const iterator = input instanceof Set ? Set.prototype.values.call(input) : undefined
        const total = Array.isArray(input) ? input.length : setSize?.call(input)
        const count = Math.min(total, maxItems)

        for (let index = 0; index < count && remainingNodes > 0; index++) {

            const key = String(index)
            const item = iterator ? iterator.next().value : propertyValue(input, key)
            items.push(field(item, path, key))

        }

        if (items.length < total) {
            items.push(`… ${total - items.length} more`)
        }

        return items

    }

    function record(
        input: object,
        path: string[]
    ): Record<string, unknown> {

        const entries: [string, unknown][] = []
        const iterator = input instanceof Map ? Map.prototype.entries.call(input) : undefined
        const keys = iterator ? undefined : Object.keys(input)
        const total = keys?.length ?? mapSize?.call(input)
        const count = Math.min(total, maxFields)

        for (let index = 0; index < count && remainingNodes > 0 && remainingText > 0; index++) {

            let key: string
            let data: unknown

            if (iterator) {

                const entry = iterator.next()

                if (entry.done) {
                    break
                }

                const [mapKey, value] = entry.value
                key = typeof mapKey === 'object' || typeof mapKey === 'function' ? `[Key ${index}]` : String(mapKey)
                data = value

            } else {

                key = keys?.[index] ?? ''
                const property = Object.getOwnPropertyDescriptor(input, key)
                data = property && 'value' in property ? property.value : '[Getter]'

            }

            const name = cleanText(key.slice(0, 256))
            remainingText -= name.length
            entries.push([name, key.length > 256 ? omitted : field(data, path, name)])

        }

        if (total > entries.length) {
            entries.push(['…', `${total - entries.length} more fields`])
        }

        return Object.fromEntries(entries)

    }

    function errorLocation(
        input: Error,
        path: string[],
        error: LogError
    ): void {

        if (!maxFrames || isRedacted(path, 'stack')) {
            return
        }

        // V8 provides the stack as a native accessor. Avoid calling user-defined accessors.
        const property = Object.getOwnPropertyDescriptor(input, 'stack')
        const stack = property?.get && property.get === stackGetter ? property.get.call(input) : property?.value

        if (typeof stack !== 'string') {
            return
        }

        const frames: string[] = []

        for (const line of stack.slice(0, 32768).split('\n')) {

            const frame = line.trim().replace(/^at /, '').replace(/^<anonymous> \((.*)\)$/, '$1').replaceAll('\\', '/')
            const isLocation = /^\s+at /.test(line) || frame.includes('@')

            if (!isLocation || !/:\d+:\d+\)?$/.test(frame)) {
                continue
            }

            if (excluded.some(part => frame.includes(part))) {
                continue
            }

            frames.push(text(source?.location(frame) ?? frame))

            if (frames.length >= maxFrames) {
                break
            }

        }

        const location = frames.shift()

        if (location && !isRedacted(path, 'source')) {

            error.source = location

            if (options.codeFrame && source && !isRedacted(path, 'frame')) {

                const excerpt = source.excerpt(location)

                if (excerpt) {
                    error.frame = text(excerpt)
                }

            }

        }

        if (frames.length) {
            error.stack = frames
        }

    }

    function errorRecord(
        input: Error,
        path: string[]
    ): LogError {

        const name = propertyValue(input, 'name') ?? propertyValue(Object.getPrototypeOf(input), 'name')
        const message = propertyValue(input, 'message')

        const errorName = typeof name === 'string' ? name : 'Error'
        const errorMessage = typeof message === 'string' ? message : ''

        const result: LogError = {
            name: isRedacted(path, 'name') ? redacted : text(errorName),
            message: isRedacted(path, 'message') ? redacted : text(errorMessage),
        }

        errorRecords.add(result)

        for (const key of ['code', 'statusCode', 'metadata', 'meta', 'cause', 'errors'] as const) {

            const detail = propertyValue(input, key)

            if (detail !== undefined) {
                result[key] = field(detail, path, key)
            }

        }

        errorLocation(input, path, result)
        return result

    }

    function collection(
        input: object,
        path: string[]
    ): unknown {

        if (input instanceof Error) {
            return errorRecord(input, path)
        }

        if (input instanceof Date) {

            const valid = Number.isFinite(Date.prototype.getTime.call(input))
            return valid ? Date.prototype.toISOString.call(input) : null

        }

        if (ArrayBuffer.isView(input) || input instanceof ArrayBuffer) {
            return `[${input.byteLength} bytes]`
        }

        if (Array.isArray(input) || input instanceof Set) {
            return array(input, path)
        }

        return record(input, path)

    }

    function visit(
        input: unknown,
        path: string[]
    ): unknown {

        if (--remainingNodes < 0) {
            return omitted
        }

        if (input === null || typeof input === 'boolean' || Number.isFinite(input)) {
            return input
        }

        if (typeof input === 'function') {
            return '[Function]'
        }

        if (typeof input !== 'object') {
            return text(String(input))
        }

        if (ancestors.has(input)) {
            return '[Circular]'
        }

        if (ancestors.size >= maxDepth) {
            return omitted
        }

        ancestors.add(input)

        try {
            return collection(input, path)
        } catch {
            return '[Unprintable]'
        } finally {
            ancestors.delete(input)
        }

    }

    return visit(value, [])

}
