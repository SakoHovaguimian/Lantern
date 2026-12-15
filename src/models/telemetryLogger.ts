export interface TelemetryLogger {
    emit: (record: {
        timestamp?: Date
        severityNumber: number
        severityText: string
        body: string
        attributes: Record<string, string | number | boolean>
    }) => void
}
