# Phase 4 Accessibility Review

## Checks performed

- Search field and filters expose accessible names; result, toast, and error states use status/live/alert semantics.
- Dialogs expose `role=dialog`, `aria-modal`, and labelled headings. Keyboard tests cover initial focus, Tab/Shift+Tab wrapping, Escape close, body scroll lock, and focus return.
- Search suggestions use combobox/listbox/option semantics, keyboard selection, and Escape dismissal. Ctrl+K is tested; Command+K platform hint/handler is covered by the UI suite.
- Company status includes a readable text label in addition to color. Reduced-motion CSS is present.
- Storage denial is simulated; theme and app functionality remain available.
- Selected foreground/background pairs were calculated from current design tokens: light secondary text #64748b on #f8f9fc is 4.52:1 and on white 4.76:1; dark secondary #a4adbd on #191b22 is 7.61:1; primary #7c3aed on white is 5.70:1 and dark primary #a78bfa on #191b22 is 6.32:1. These representative pairs meet WCAG AA normal-text contrast. This is not an exhaustive audit of every component/state.
- Playwright checked narrow widths and portrait/landscape viewport dimensions, with no document horizontal overflow. Mobile comparison remains inside a labelled, keyboard-scrollable region.

## Remaining limits

No axe-core or other automated accessibility scanner is installed. No screen reader, voice control, physical mobile device, real Safari, Firefox, or WebKit run was available. Actual browser zoom at 200% was not verified. Therefore this review does not claim complete WCAG compliance; manual assistive-technology and zoom testing remains part of a final audit.
