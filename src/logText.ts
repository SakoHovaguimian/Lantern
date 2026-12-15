const secretField = /password|passwd|passphrase|secret|token|authorization|cookie|apikey|privatekey|accesskey|credential|sessionid|signature|^(pass|pwd|otp|auth|pin|smtpPass|ticket|key|authCode)$/i
const terminalSequence = /(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]|(?:\x1b\]|\x9d)[^\x07\x1b\x9c]*(?:\x07|\x1b\\|\x9c)?/g
const assignment = /(\b(?:password|passwd|passphrase|api[_-]?key|secret|authorization|access[_-]?token|refresh[_-]?token|private[_-]?key|session[_-]?id|signature|token|pwd|otp|pin|auth(?:[_-]?code)?|pass|ticket|cookie|credential|access[_-]?key|smtp[_-]?pass)\s*[=:]\s*)(?:(?:Bearer|Basic)\s+)?(?:"(?:\\.|[^"\\])*(?:"|$)|'(?:\\.|[^'\\])*(?:'|$)|[^\s,;&]+)/gi
const quotedField = /"([^"\\]+)"\s*:\s*("(?:\\.|[^"\\])*(?:"|$)|-?[\d.eE+-]+|true|false|null)/g

export const redacted = '[REDACTED]'

// **************************************
// MARK: - IDENTIFY SECRET FIELDS
// **************************************

export function isSecretField(name: string): boolean {
    return secretField.test(name.replace(/[^a-z0-9]/gi, ''))
}

// **************************************
// MARK: - CLEAN TEXT
// **************************************

export function cleanText(value: string): string {

    const text = value
        .replace(terminalSequence, '')
        .replace(/\r\n?/g, '\n')
        .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/\b(\w+:\/\/)[^/\s@]+@/g, '$1[REDACTED]@')
        .replace(quotedField, (entry, name: string) => isSecretField(name) ? `"${name}":"${redacted}"` : entry)
        .replace(/\b((?:set-)?cookie\s*[:=])[^\n]*/gi, '$1 [REDACTED]')
        .replace(assignment, '$1[REDACTED]')
        .replace(/\b(Bearer|Basic)\s+[^\s,;"]+/gi, '$1 [REDACTED]')
        .replace(/([?&](?:[\w-]*token|api[_-]?key|password|secret|signature)=)[^&#\s]*/gi, '$1[REDACTED]')

    return text

}
