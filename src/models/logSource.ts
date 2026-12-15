export interface LogSource {

    location(frame: string): string
    excerpt(location: string): string | undefined

}
