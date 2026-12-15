export interface LogError {
    name: string
    message: string
    code?: unknown
    statusCode?: unknown
    meta?: unknown
    metadata?: unknown
    source?: string
    frame?: string
    stack?: string[]
    cause?: unknown
    errors?: unknown
}
