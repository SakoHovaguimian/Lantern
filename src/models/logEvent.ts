import type { LogLevel } from './logLevel.js'
import type { RequestLog } from './requestLog.js'
import type { WidgetKind } from './widgetKind.js'

export interface LogEvent {
    level: LogLevel
    time?: string
    name?: string
    traceId?: string
    context?: Record<string, unknown>
    message?: string
    data?: unknown[]
    request?: RequestLog
    kind?: WidgetKind | 'raw' | 'space' | 'timer' | 'step' | 'spinner' | 'progress'
    durationMs?: number
    current?: number
    total?: number
    repetitions?: number
}

export type LogDetails = Omit<LogEvent, 'level'>
export type ActivityDetails = Pick<LogEvent, 'kind' | 'message' | 'current' | 'total'>
