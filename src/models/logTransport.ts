import type { LogEvent } from './logEvent.js'

export interface LogTransport {
    write: (event: Readonly<LogEvent>) => void | Promise<void>
    flush?: () => void | Promise<void>
}

export type LogWriter = (
    text: string,
    stream: 'stdout' | 'stderr'
) => void | Promise<void>
