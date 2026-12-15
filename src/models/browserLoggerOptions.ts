import type { LogOutputFormat } from './logOutputFormat.js'
import type { LogTheme, LogThemeName } from './logTheme.js'
import type { LogThreshold } from './logThreshold.js'
import type { LogValueOptions } from './logValueOptions.js'

export interface BrowserLoggerOptions {
    name?: string
    level?: LogThreshold
    traceId?: string
    format?: LogOutputFormat
    theme?: LogThemeName | LogTheme
    icons?: boolean
    colors?: boolean
    timestamps?: boolean
    values?: LogValueOptions
    console?: Pick<Console, 'log' | 'debug' | 'info' | 'warn' | 'error' | 'table' | 'groupCollapsed' | 'groupEnd'>
}
