import { inspect } from 'node:util'

import { projectSource } from './logFrames.js'
import type { LogError } from './models/logError.js'
import type { LogValueOptions } from './models/logValueOptions.js'
import { isSanitizedError, sanitize as sanitizeArgument } from './sanitize.js'

export { cleanText, isSanitizedError, type LogValueOptions } from './sanitize.js'

// **************************************
// MARK: - SANITIZE WITH LOCAL STACK LOCATIONS
// **************************************

export function sanitize(
    value: unknown,
    options?: LogValueOptions
): unknown {
    return sanitizeArgument(value, options, options?.source ?? projectSource)
}

// **************************************
// MARK: - INSPECT SANITIZED VALUES
// **************************************

function inspectValue(
    value: unknown,
    multiline: boolean
): string {

    const formatted = inspect(value, {
        breakLength: multiline ? 76 : Infinity,
        compact: true,
        customInspect: false,
        depth: null,
        maxArrayLength: null,
        maxStringLength: null,
    })

    return formatted

}

// **************************************
// MARK: - HONO COMPACT TEXT
// **************************************

// Hide extra object arguments only in the text view. Transports retain the complete event.
export function honoText(message: string | undefined, data: unknown[]): string {

    const values = message === undefined ? data : [message, ...data]
    const parts: string[] = []

    for (const value of values) {

        if (typeof value === 'object' && !isSanitizedError(value)) {

            if (!message) {
                parts.push(inspectValue(value, false))
            }

            continue

        }

        parts.push(formatValue(value, false).trim())

    }

    return parts.filter(Boolean).join(' ')

}

// **************************************
// MARK: - COMPACT FIELD
// **************************************

function compactField(value: unknown): string {

    if (typeof value === 'string' && value && !/\s/.test(value)) {
        return value
    }

    return inspectValue(value, false)

}

// **************************************
// MARK: - ERROR DESCRIPTION
// **************************************

function description(error: LogError): string {
    return error.message ? `${error.name}: ${error.message}` : error.name
}

// **************************************
// MARK: - COMPACT ERROR CHAIN
// **************************************

function compactError(error: LogError): string {

    const parts = [description(error)]

    if (error.code !== undefined) {
        parts.push(`code=${compactField(error.code)}`)
    }

    if (error.cause !== undefined) {
        parts.push(`caused by ${formatValue(error.cause, false)}`)
    }

    if (Array.isArray(error.errors)) {
        parts.push(`errors=${error.errors.length}`)
    }

    return parts.join('  ')

}

// **************************************
// MARK: - ERROR DETAILS
// **************************************

export function errorFields(value: unknown): [string, string][] {

    if (!isSanitizedError(value)) {
        return [['error', formatValue(value, false)]]
    }

    const fields: [string, string][] = [['error', description(value)]]

    for (const key of ['code', 'statusCode', 'metadata', 'meta', 'source', 'frame'] as const) {

        if (value[key] !== undefined) {
            fields.push([key, formatValue(value[key])])
        }

    }

    if (value.stack?.length) {
        fields.push(['stack', value.stack.join('\n')])
    }

    if (value.cause !== undefined) {
        fields.push(['cause', formatValue(value.cause, false)])
    }

    if (Array.isArray(value.errors)) {

        for (const [index, error] of value.errors.entries()) {
            fields.push([`error ${index + 1}`, formatValue(error, false)])
        }

    } else if (value.errors !== undefined) {
        fields.push(['errors', formatValue(value.errors, false)])
    }

    return fields

}

// **************************************
// MARK: - FORMAT SANITIZED LOG VALUE
// **************************************

export function formatValue(
    value: unknown,
    multiline = true
): string {

    if (typeof value === 'string') {
        return value
    }

    if (isSanitizedError(value)) {

        if (!multiline) {
            return compactError(value)
        }

        const lines = errorFields(value).map(([key, detail]) => key === 'error' ? detail : `${key}  ${detail}`)
        return lines.join('\n')

    }

    if (!multiline && value && typeof value === 'object' && !Array.isArray(value)) {

        const pairs = Object.entries(value).map(([key, item]) => `${compactField(key)}=${compactField(item)}`)
        return pairs.join('  ') || '{}'

    }

    return inspectValue(value, multiline)

}
