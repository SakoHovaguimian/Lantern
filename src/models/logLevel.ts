export const logLevels = {
    trace: {
        title: 'TRACE',
        icon: '·',
        color: '156;174;198',
        background: '36;48;66',
    },
    log: {
        title: 'LOG',
        icon: '◎',
        color: '239;243;253',
        background: '44;54;71',
    },
    info: {
        title: 'INFO',
        icon: 'i',
        color: '137;202;255',
        background: '20;48;74',
    },
    success: {
        title: 'SUCCESS',
        icon: '✓',
        color: '91;230;175',
        background: '17;56;47',
    },
    warn: {
        title: 'WARNING',
        icon: '!',
        color: '255;203;107',
        background: '65;47;20',
    },
    error: {
        title: 'ERROR',
        icon: '✕',
        color: '255;128;140',
        background: '71;31;45',
    },
    fatal: {
        title: 'FATAL',
        icon: '‼',
        color: '255;239;241',
        background: '162;32;60',
    },
    debug: {
        title: 'DEBUG',
        icon: '◇',
        color: '200;165;255',
        background: '49;33;71',
    },
    assert: {
        title: 'ASSERT',
        icon: '◆',
        color: '100;225;235',
        background: '18;57;64',
    },
} as const

export type LogLevel = keyof typeof logLevels
