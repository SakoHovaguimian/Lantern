import type { PrettyLogger } from '../prettyLogger.js'

export async function mediaUpload(log: PrettyLogger, traced = true) {

    const controller = log.child({ service: 'MediaController' })
    const service = log.child({ service: 'MediaService' })
    const repo = log.child({ service: 'MediaRepo' })
    const records = new Map<number, number>()
    const reads: Record<string, unknown> = {}

    async function createMedia(id: number, size: number) {

        const save = () => records.set(id, size)
        const measure = repo.hasContext('trace_id')
        reads.measure = measure

        if (measure) {
            await repo.measure('Insert media', save)
        } else {
            save()
        }

        repo.success('Media saved', { media_id: id })

    }

    async function storeMedia(file: File) {

        const trace_id = service.getContextValue('trace_id')
        reads.trace_id = trace_id
        if (typeof trace_id === 'string') {
            service.debug('Reading upload', { size_bytes: file.size })
        }

        const bytes = await file.arrayBuffer()
        await createMedia(42, bytes.byteLength)
        service.info('Preparing media response')

    }

    async function uploadMedia(file: File) {

        const fields = traced ? { operation: 'upload_media', trace_id: 'tr_A' } : { operation: 'upload_media' }

        await controller.withContext(fields, async () => {
            reads.context = controller.getContext()
            controller.info('Upload started')
            await storeMedia(file)
            controller.success('Upload complete')
        })

        reads.after = controller.hasContext('trace_id')
        controller.info('Back in request scope')

    }

    // In Obelisk, honoLogger supplies this outer scope.
    await log.withContext({ request_id: 'req_91' }, () => uploadMedia(new File(['Sample upload'], 'example.txt')))
    return reads

}
