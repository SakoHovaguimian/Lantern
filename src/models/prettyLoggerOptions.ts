import type { LogOutputFormat } from './logOutputFormat.js'
import type { LogStyleOptions } from './logStyleOptions.js'
import type { LogThreshold } from './logThreshold.js'
import type { LogTransport, LogWriter } from './logTransport.js'
import type { LogValueOptions } from './logValueOptions.js'

export interface PrettyLoggerOptions extends LogStyleOptions {
    name?: string
    level?: LogThreshold
    format?: LogOutputFormat
    verbose?: boolean
    timestamps?: boolean
    useIcons?: boolean
    useTraceId?: boolean
    traceId?: string
    payloads?: boolean
    values?: LogValueOptions
    sampleRate?: number
    collapseRepeats?: boolean
    live?: boolean
    write?: LogWriter
    transports?: readonly LogTransport[]
    onError?: (error: unknown) => void
    clock?: () => Date
}
