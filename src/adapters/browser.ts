import { contextSnapshot, contextValue, hasContext } from '../logContext.js'
import type { BrowserLogger } from '../models/browserLogger.js'
import type { BrowserLoggerOptions } from '../models/browserLoggerOptions.js'
import type { LogLevel } from '../models/logLevel.js'
import { severity } from '../models/logThreshold.js'
import type { TableOptions } from '../models/tableOptions.js'
import { themePalette } from '../models/themePalette.js'
import { cleanText, sanitize } from '../sanitize.js'
import { validateOptions } from '../validateOptions.js'

export type { BrowserLogger } from '../models/browserLogger.js'
export type { BrowserLoggerOptions } from '../models/browserLoggerOptions.js'
export type { LogContext } from '../models/logContext.js'

// **************************************
// MARK: - CONSOLE METHOD
// **************************************

function consoleMethod(level: LogLevel) {

    if (level === 'error' || level === 'assert' || level === 'fatal') {
        return 'error'
    }

    if (level === 'trace') {
        return 'debug'
    }

    if (level === 'success') {
        return 'info'
    }

    return level

}

// **************************************
// MARK: - BROWSER LOGGER
// **************************************

export function createBrowserLogger(options: BrowserLoggerOptions = {}): BrowserLogger {

    validateOptions(options, 'browser')

    const output = options.console ?? console
    const format = options.format ?? 'compact'
    const theme = typeof options.theme === 'string' ? { extends: options.theme } : options.theme ?? {}
    const palette = themePalette(theme, theme.extends === 'ascii')
    const icons = format !== 'plain' && (options.icons ?? theme.extends !== 'minimal')
    const colors = format !== 'plain' && options.colors !== false
    const name = options.name && cleanText(options.name)
    const threshold = severity[options.level ?? 'debug']
    const isEnabled = (level: LogLevel) => severity[level] >= threshold

    function scoped(bindings?: Record<string, unknown>): BrowserLogger {

        const context = bindings && sanitize(bindings, options.values)

        function emit(
            level: LogLevel,
            messages: unknown[],
            kind?: 'table' | 'json',
            table?: TableOptions
        ): void {

            if (!isEnabled(level)) {
                return
            }

            const time = options.timestamps === false ? undefined : new Date().toISOString()
            const values = messages.filter(value => value !== undefined).map(value => sanitize(value, options.values))
            const hasHeadline = !kind && typeof values[0] === 'string'
            const message = hasHeadline ? values.shift() as string : undefined
            const method = consoleMethod(level)

            if (format === 'json') {

                if (table) {
                    values.push(sanitize(table, options.values))
                }

                const event = {
                    level,
                    time,
                    name,
                    context,
                    message,
                    kind,
                    data: values.length ? values : undefined,
                }

                output[method](JSON.stringify(event))
                return

            }

            const style = palette.levels[level]
            const label = icons && style.icon ? `${style.icon} ${style.title}` : style.title
            const title = kind === 'table' ? cleanText(table?.title ?? 'Table') : message
            const parts = [name && `[${name}]`, title, time?.slice(11, 23)].filter(Boolean)
            const headline = parts.join('  ')
            const foreground = `color:rgb(${style.color.replaceAll(';', ',')})`
            const background = style.background ? `background:rgb(${style.background.replaceAll(';', ',')})` : ''
            const badge = `${foreground};${background};font-weight:700;border-radius:3px;padding:2px 5px`

            // Keep user strings out of the format string so %s, %c and %o stay literal.
            const header = colors ? ['%c%s%c  %s', badge, label, '', headline] : ['%s  %s', label, headline]
            const details: unknown[] = context ? [context] : []

            if (kind === 'json') {
                details.push(JSON.stringify(values[0], null, 2))
            } else if (!kind) {
                details.push(...values)
            }

            const group = format === 'pretty' && (details.length > 0 || kind === 'table')

            if (group) {
                output.groupCollapsed(...header)
            }

            try {

                if (!group) {
                    output[method](...header, ...details)
                } else if (details.length) {
                    output[method]('%s', '', ...details)
                }

                if (kind === 'table') {
                    output.table(values[0], table?.columns)
                }

            } finally {

                if (group) {
                    output.groupEnd()
                }

            }

        }

        const logger: BrowserLogger = {
            isEnabled,
            getContext: () => contextSnapshot(bindings),
            getContextValue: key => contextValue(key, bindings),
            hasContext: key => hasContext(key, bindings),
            trace: (...args) => emit('trace', args),
            debug: (...args) => emit('debug', args),
            log: (...args) => emit('log', args),
            info: (...args) => emit('info', args),
            success: (...args) => emit('success', args),
            warn: (...args) => emit('warn', args),
            error: (...args) => emit('error', args),
            fatal: (...args) => emit('fatal', args),
            assert: (condition, ...args) => {

                if (!condition) {
                    emit('assert', args.length ? args : ['Assertion failed'])
                }

            },
            json: data => emit('info', [data], 'json'),
            table: (data, table) => emit('info', [data], 'table', table),
            child: fields => scoped({ ...bindings, ...fields }),
        }

        return logger

    }

    return scoped()

}

export const browserLog = createBrowserLogger()
