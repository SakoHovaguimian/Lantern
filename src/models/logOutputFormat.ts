export const logFormats = ['compact', 'pretty', 'plain', 'json'] as const

export type LogOutputFormat = typeof logFormats[number]
