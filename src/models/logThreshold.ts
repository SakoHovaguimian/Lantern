import type { LogLevel } from './logLevel.js'

export const logThresholds = ['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'] as const

export type LogThreshold = typeof logThresholds[number]

export const severity: Record<LogLevel | 'silent', number> = {
    trace: 1,
    debug: 5,
    log: 9,
    info: 9,
    success: 9,
    warn: 13,
    assert: 17,
    error: 17,
    fatal: 21,
    silent: Infinity,
}
