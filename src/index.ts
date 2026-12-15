import type { PrettyLoggerOptions } from './models/prettyLoggerOptions.js'
import { PrettyLogger } from './prettyLogger.js'

export { createStyle, defineTheme, logThemeNames } from './logFormat.js'
export type { LatencyOptions, LogLevel, LogStyle, LogTheme, LogThemeName } from './logFormat.js'
export { latencyUnits } from './models/latencyOptions.js'
export type { ChildIdentifiers } from './models/childIdentifiers.js'
export type { ChildRegistrationOptions } from './models/childRegistrationOptions.js'
export type { LogContext } from './models/logContext.js'
export type { LogEvent } from './models/logEvent.js'
export { logLayouts, type LogLayout } from './models/logLayout.js'
export { logFormats, type LogOutputFormat } from './models/logOutputFormat.js'
export { type LogThreshold, logThresholds } from './models/logThreshold.js'
export type { LogTransport, LogWriter } from './models/logTransport.js'
export type { LogSource } from './models/logSource.js'
export type { LogStyleOptions } from './models/logStyleOptions.js'
export type { TableOptions } from './models/tableOptions.js'
export type { LogValueOptions } from './models/logValueOptions.js'
export type { PrettyLoggerOptions } from './models/prettyLoggerOptions.js'
export type { RequestLog } from './models/requestLog.js'
export { LoggerService } from './loggerService.js'
export { PrettyLogger } from './prettyLogger.js'

// **************************************
// MARK: - CREATE LOGGER
// **************************************

export function createLogger(options: PrettyLoggerOptions = {}): PrettyLogger {
    return new PrettyLogger(options)
}

export const log = createLogger()
