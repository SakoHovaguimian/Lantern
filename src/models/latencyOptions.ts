export const latencyUnits = ['ms', 's', 'auto'] as const

export interface LatencyOptions {
    warnMs?: number
    errorMs?: number
    maxMs?: number
    width?: number
    unit?: typeof latencyUnits[number]
}
