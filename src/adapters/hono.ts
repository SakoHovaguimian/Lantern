import { randomUUID } from "node:crypto"
import type { Context, HonoRequest, ValidationTargets } from "hono"
import { createMiddleware } from "hono/factory"
import { routePath } from "hono/route"

import type { PrettyLogger } from '../prettyLogger.js'

export const ContextLoggerKey = "logger"
export const ContextRequestIdKey = "request_id"
export const ContextErrorIdKey = "error_id"
export const ContextLogResponseKey = "logResponse"
export const ContextLogErrorKey = "logError"

// **************************************
// MARK: - LOGGER
// **************************************

export function getLoggerFromContext(context: Context): PrettyLogger | undefined {
    return context.get(ContextLoggerKey)
}

// **************************************
// MARK: - REQUEST ID
// **************************************

export function getRequestIdFromContext(context: Context): string | undefined {
    return context.get(ContextRequestIdKey)
}

// **************************************
// MARK: - ERROR ID
// **************************************

export function getErrorIdFromContext(context: Context): string | undefined {
    return context.get(ContextErrorIdKey)
}

// **************************************
// MARK: - HONO LOGGER
// **************************************

export function honoLogger(rootLogger: PrettyLogger) {

    const middleware = createMiddleware(async (context, next) => {

        // Both the app and its routers install this middleware. Only the outer one owns the log.
        if (getRequestIdFromContext(context) && getLoggerFromContext(context)) {

            await next()
            return

        }

        const request_id = context.req.header("x-request-id")?.trim() || randomUUID()
        const error_id = request_id
        const logger = getLoggerFromContext(context) || rootLogger
        const logPayloads = logger.logsHttpPayloads
        const startedAt = performance.now()

        context.set(ContextLoggerKey, logger)
        context.set(ContextRequestIdKey, request_id)
        context.set(ContextErrorIdKey, error_id)
        context.header("x-request-id", request_id)

        try {
            await logger.withContext({ request_id }, next)
        } catch (error) {

            logger.request({
                request_id,
                error_id,
                method: context.req.method,
                route: routePath(context, -1) || context.req.path,
                status: 500,
                durationMs: Math.round(performance.now() - startedAt),
                error,
            })

            throw error

        }

        const status = context.res.status
        const durationMs = Math.round(performance.now() - startedAt)

        // Native redirects and fetch responses can have immutable headers. Let Hono update them.
        if (context.res.headers.get("x-request-id") !== request_id) {
            context.header("x-request-id", request_id)
        }

        if (status >= 400 && !context.res.headers.has("x-error-id")) {
            context.header("x-error-id", error_id)
        }

        // Use already validated JSON only. Reading raw bodies here would consume streams.
        const request: HonoRequest<string, ValidationTargets> = context.req
        const query = logPayloads ? request.queries() : undefined
        const route = routePath(context, -1)

        logger.request({
            request_id,
            error_id: context.res.headers.get("x-error-id") ?? undefined,
            method: context.req.method,
            route: route && !route.endsWith("*") ? route : context.req.path,
            status,
            durationMs,
            query: query && Object.keys(query).length ? query : undefined,
            requestBody: logPayloads ? request.valid("json") : undefined,
            responseBody: context.get(ContextLogResponseKey),
            error: context.get(ContextLogErrorKey) ?? context.error,
        })

    })

    return middleware

}
