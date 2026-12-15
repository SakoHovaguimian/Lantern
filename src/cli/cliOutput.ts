// A downstream tool such as head can finish while the gallery is still printing.
export function handleClosedPipe(error: NodeJS.ErrnoException): void {

    if (error.code === 'EPIPE') {
        process.exit(0)
    }

    throw error

}
