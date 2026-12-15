import type { LatencyOptions } from './latencyOptions.js'
import type { LogTheme, LogThemeName } from './logTheme.js'

export interface LogStyleOptions {
    theme?: LogThemeName | LogTheme
    colors?: boolean
    icons?: boolean
    width?: number
    latency?: LatencyOptions
    ascii?: boolean
}
