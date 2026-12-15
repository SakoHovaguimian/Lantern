import type { LatencyOptions } from './latencyOptions.js'
import type { LogLayout } from './logLayout.js'
import type { LogTheme, LogThemeName } from './logTheme.js'

export interface LogStyleOptions {
    layout?: LogLayout
    theme?: LogThemeName | LogTheme
    colors?: boolean
    icons?: boolean
    width?: number
    latency?: LatencyOptions
    ascii?: boolean
}
