import type { RequestLog } from './models/requestLog.js'

const fields: Record<keyof RequestLog, true> = {
    request_id: true,
    error_id: true,
    method: true,
    route: true,
    status: true,
    durationMs: true,
    query: true,
    requestBody: true,
    responseBody: true,
    error: true,
    source: true,
}

// Only fixed diagnostics are safe to print before request data has been sanitized.
export class InvalidRequestError extends TypeError {}

export function validateRequest(request: RequestLog): void {

    if (typeof request?.request_id !== 'string') {
        throw new InvalidRequestError('request() requires a string request_id')
    }

    if (request.error_id !== undefined && typeof request.error_id !== 'string') {
        throw new InvalidRequestError('request() expects error_id to be a string when supplied')
    }

    if (typeof request.method !== 'string' || typeof request.route !== 'string') {
        throw new InvalidRequestError('request() requires strings for method and route')
    }

    if (request.source !== undefined && typeof request.source !== 'string') {
        throw new InvalidRequestError('request() expects source to be a string when supplied')
    }

    if (!Number.isInteger(request.status) || typeof request.durationMs !== 'number') {
        throw new InvalidRequestError('request() requires an integer status and numeric durationMs')
    }

    for (const key of Object.keys(request)) {
        if (!Object.hasOwn(fields, key)) {
            throw new InvalidRequestError('Unknown request() field. Use request_id and optional error_id for IDs and child() for custom fields')
        }
    }

}
