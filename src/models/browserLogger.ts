import type { LogContext } from './logContext.js'
import type { LogLevel } from './logLevel.js'
import type { TableOptions } from './tableOptions.js'

export type BrowserLogger = Record<Exclude<LogLevel, 'assert'>, (...messages: unknown[]) => void> & {
    child: (fields: Record<string, unknown>) => BrowserLogger
    getContext: () => LogContext
    getContextValue: (key: string) => unknown
    hasContext: (key?: string) => boolean
    isEnabled: (level: LogLevel) => boolean
    assert: (
        condition: unknown,
        ...messages: unknown[]
    ) => void
    table: (
        data: unknown,
        options?: TableOptions
    ) => void
    json: (data: unknown) => void
}
