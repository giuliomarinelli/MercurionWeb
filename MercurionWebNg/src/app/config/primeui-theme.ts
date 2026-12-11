import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura-compat'

export const mercurionPrimeTheme = {
  // PrimeNG 22 sets .p-component to "normal"; legacy widgets inherited the app's 1.5 line height.
  preset: definePreset(Aura, { semantic: { typography: { lineHeight: '1.5' } } }),
  options: { darkModeSelector: '.dark' }
}
