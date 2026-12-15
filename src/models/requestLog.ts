export type RequestLog = {
    requestId: string
    errorId?: string
    method: string
    route: string
    status: number
    durationMs: number
    query?: unknown
    requestBody?: unknown
    responseBody?: unknown
    error?: unknown
    source?: string
}
