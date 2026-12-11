// Angular's build/serve "define" option supplies this value when the owner configures a license.
declare const MERCURION_PRIMEUI_LICENSE: string

export const primeUiLicense = typeof MERCURION_PRIMEUI_LICENSE === 'string' ? MERCURION_PRIMEUI_LICENSE : undefined
