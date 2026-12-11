import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura-compat'

export const mercurionPrimeTheme = {
  // PrimeNG 22 sets .p-component to "normal"; legacy widgets inherited the app's 1.5 line height.
  preset: definePreset(Aura, {
    semantic: { typography: { lineHeight: '1.5' } },
    components: {
      tabs: {
        tablist: { borderWidth: '0' },
        tab: { margin: '0' },
        // The v22 scroll viewport clips a bar placed over the tablist border.
        // Draw the separator inside the viewport and retain the legacy bar's trailing pixel.
        css: `
          .p-tablist { box-shadow: inset 0 -1px var(--p-tabs-tablist-border-color); }
          .p-tablist-active-bar { box-sizing: content-box; padding-inline-end: 1px; }
        `,
      },
    },
  }),
  options: { darkModeSelector: '.dark' }
}
