import type { LogContext } from './models/logContext.js'
import { sanitize } from './sanitize.js'

// IDs and other scalar fields can be read without copying the rest of the context.
function copyValue(value: unknown): unknown {

    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
        return value
    }

    try {
        return structuredClone(value)
    } catch {
        // A field may contain functions or other values that cannot be cloned.
        return sanitize(value)
    }

}

export function contextSnapshot(bindings?: LogContext, scope?: LogContext): LogContext {

    const fields = { ...bindings, ...scope }

    for (const key of Object.keys(fields)) {
        fields[key] = copyValue(fields[key])
    }

    return Object.freeze(fields)

}

export function contextValue(key: string, bindings?: LogContext, scope?: LogContext): unknown {

    if (scope && Object.hasOwn(scope, key)) {
        return copyValue(scope[key])
    }

    return bindings && Object.hasOwn(bindings, key) ? copyValue(bindings[key]) : undefined

}

export function hasContext(key?: string, bindings?: LogContext, scope?: LogContext): boolean {

    if (key === undefined) {
        return Boolean((scope && Object.keys(scope).length) || (bindings && Object.keys(bindings).length))
    }

    return Boolean((scope && Object.hasOwn(scope, key)) || (bindings && Object.hasOwn(bindings, key)))

}
