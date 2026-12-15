export type RequestLog = {
    request_id: string
    error_id?: string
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
