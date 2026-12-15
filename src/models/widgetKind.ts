export const widgetKinds = [
    'title',
    'section',
    'divider',
    'box',
    'tree',
    'table',
    'list',
    'keyValue',
    'json',
    'diff',
    'summary',
    'banner',
] as const

export type WidgetKind = typeof widgetKinds[number]
