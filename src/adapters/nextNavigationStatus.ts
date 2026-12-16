// Next.js throws navigation signals before the App Router constructs a Response.
// Read only known digests so the Fetch adapter can run without a Next.js dependency.
export function nextNavigationStatus(error: unknown, request: Request): number | undefined {

    if (typeof error !== 'object' || error === null) {
        return undefined
    }

    let digest: unknown
    try {
        digest = Object.getOwnPropertyDescriptor(error, 'digest')?.value
    } catch {
        // A proxy can reject inspection. Preserve the original exception.
        return undefined
    }

    if (typeof digest !== 'string') {
        return undefined
    }

    if (digest === 'NEXT_NOT_FOUND') {
        return 404
    }

    const fallback = /^NEXT_HTTP_ERROR_FALLBACK;(401|403|404)$/.exec(digest)
    if (fallback) {
        return Number(fallback[1])
    }

    // Destinations may contain semicolons. Only the final status belongs in the log.
    const redirect = /^NEXT_REDIRECT;(?:push|replace);.+;(303|307|308);$/.exec(digest)
    if (!redirect) {
        return undefined
    }

    // The App Router uses See Other for form and action redirects to prevent resubmission.
    if (request.method === 'POST') {

        const type = request.headers.get('content-type')
        const form = type === 'application/x-www-form-urlencoded' || type?.startsWith('multipart/form-data')

        if (form || request.headers.has('next-action')) {
            return 303
        }

    }

    return Number(redirect[1])

}
