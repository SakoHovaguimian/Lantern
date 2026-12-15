import type { LogLevel } from './logLevel.js'
import type { TableOptions } from './tableOptions.js'

export type BrowserLogger = Record<Exclude<LogLevel, 'assert'>, (...messages: unknown[]) => void> & {
    child: (fields: Record<string, unknown>) => BrowserLogger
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
