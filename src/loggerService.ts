import type { PrettyLogger } from './prettyLogger.js'

export abstract class LoggerService {

    public abstract readonly serviceName: string

    private scopedLogger?: PrettyLogger

    constructor(private readonly rootLogger: PrettyLogger) {}

    // **************************************
    // MARK: - SERVICE LOGGER
    // **************************************

    protected get logger(): PrettyLogger {

        this.scopedLogger ??= this.rootLogger.child({ service: this.serviceName })
        return this.scopedLogger

    }

    // **************************************
    // MARK: - LOG INIT
    // **************************************

    protected logInit(): void {
        this.logDebug('INITIALIZED')
    }

    // **************************************
    // MARK: - LOG DEBUG
    // **************************************

    protected logDebug(...message: unknown[]): void {
        this.logger.debug(...message)
    }

    // **************************************
    // MARK: - LOG INFO
    // **************************************

    protected logInfo(...message: unknown[]): void {
        this.logger.info(...message)
    }

    // **************************************
    // MARK: - LOG SUCCESS
    // **************************************

    protected logSuccess(...message: unknown[]): void {
        this.logger.success(...message)
    }

    // **************************************
    // MARK: - LOG WARNING
    // **************************************

    protected logWarning(...message: unknown[]): void {
        this.logger.warn(...message)
    }

    // **************************************
    // MARK: - LOG ERROR
    // **************************************

    protected logError(...message: unknown[]): void {
        this.logger.error(...message)
    }

    // **************************************
    // MARK: - LOG FATAL
    // **************************************

    protected logFatal(...message: unknown[]): void {
        this.logger.fatal(...message)
    }

    // **************************************
    // MARK: - LOG TABLE
    // **************************************

    protected logTable(table: unknown): void {
        this.logger.table(table)
    }

}
