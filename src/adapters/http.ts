import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import type { PrettyLogger } from '../prettyLogger.js'
import { nextNavigationStatus } from './nextNavigationStatus.js'

// **************************************
// MARK: - OBSERVE RESPONSE
// **************************************

function observeResponse(
    logger: PrettyLogger,
    request: IncomingMessage,
    response: ServerResponse,
    route: () => string | undefined,
    next: () => void
): void {

    const startedAt = performance.now()
    const incoming = request.headers['x-request-id']
    const request_id = typeof incoming === 'string' && incoming.trim() || randomUUID()

    function finished() {
        complete(response.statusCode)
    }

    function closed() {
        complete(response.writableFinished ? response.statusCode : 499)
    }

    function complete(status: number) {

        response.off('finish', finished)
        response.off('close', closed)

        logger.request({
            method: request.method ?? 'GET',
            route: route() ?? request.url ?? '/',
            request_id,
            status,
            durationMs: Math.round(performance.now() - startedAt),
        })

    }

    response.once('finish', finished)
    response.once('close', closed)
    logger.withContext({ request_id }, next)

}

// **************************************
// MARK: - EXPRESS LOGGER
// **************************************

export function expressLogger(logger: PrettyLogger) {

    const middleware = (
        request: IncomingMessage & { route?: { path?: unknown } },
        response: ServerResponse,
        next: () => void
    ) => {

        const route = () => typeof request.route?.path === 'string' ? request.route.path : request.url
        observeResponse(logger, request, response, route, next)

    }

    return middleware

}

// **************************************
// MARK: - FASTIFY LOGGER
// **************************************

export function fastifyLogger(logger: PrettyLogger) {

    const onRequest = (
        request: { raw: IncomingMessage, routeOptions?: { url?: string } },
        reply: { raw: ServerResponse },
        done: () => void
    ) => {
        observeResponse(logger, request.raw, reply.raw, () => request.routeOptions?.url, done)
    }

    return onRequest

}

// **************************************
// MARK: - WITH REQUEST LOGGER
// **************************************

export function withRequestLogger<T extends Request, A extends unknown[], R extends Response>(
    logger: PrettyLogger,
    handler: (request: T, ...args: A) => R | Promise<R>
) {

    const logged = async (
        request: T,
        ...args: A
    ): Promise<R> => {

        const startedAt = performance.now()
        const request_id = request.headers.get('x-request-id')?.trim() || randomUUID()

        const details = {
            request_id,
            method: request.method,
            route: new URL(request.url).pathname,
        }

        try {

            const response = await logger.withContext({ request_id }, () => handler(request, ...args))

            logger.request({
                ...details,
                status: response.status,
                durationMs: Math.round(performance.now() - startedAt),
            })

            return response

        } catch (error) {

            const status = nextNavigationStatus(error, request)

            logger.request({
                ...details,
                status: status ?? 500,
                durationMs: Math.round(performance.now() - startedAt),
                error: status === undefined ? error : undefined,
            })

            throw error

        }

    }

    return logged

}
