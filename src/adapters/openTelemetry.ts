import { severity } from '../models/logThreshold.js'
import type { LogTransport } from '../models/logTransport.js'
import type { TelemetryLogger } from '../models/telemetryLogger.js'

// **************************************
// MARK: - OPEN TELEMETRY TRANSPORT
// **************************************

export function openTelemetryTransport(logger: TelemetryLogger): LogTransport {

    const transport: LogTransport = {
        write(event) {

            const { time, level, message, request, ...details } = event
            const attributes: Record<string, string | number | boolean> = {}

            if (request) {

                attributes['http.request.method'] = request.method
                attributes['http.response.status_code'] = request.status
                attributes['http.route'] = request.route
                attributes['request.id'] = request.request_id
                attributes['duration.ms'] = request.durationMs
                attributes['obelisk.request'] = JSON.stringify(request)

            }

            for (const [key, value] of Object.entries(details)) {

                if (value !== undefined) {
                    attributes[`obelisk.${key}`] = typeof value === 'object' ? JSON.stringify(value) : value
                }

            }

            const fallback = request ? `${request.method} ${request.route}` : event.kind ?? level

            logger.emit({
                timestamp: time ? new Date(time) : undefined,
                severityNumber: severity[level],
                severityText: level.toUpperCase(),
                body: message ?? fallback,
                attributes,
            })

        },
    }

    return transport

}

export type { TelemetryLogger } from '../models/telemetryLogger.js'
