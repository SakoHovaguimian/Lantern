import type { LogOutputFormat } from './logOutputFormat.js'

export const logLayouts = ['hono', 'dense'] as const

export type LogLayout = typeof logLayouts[number]

export function resolveLayout(format: LogOutputFormat, layout?: LogLayout): LogLayout {

    if (format === 'plain' || format === 'json') {
        return 'dense'
    }

    // Keep inline object fields for existing compact callers.
    return layout ?? (format === 'pretty' ? 'hono' : 'dense')

}
