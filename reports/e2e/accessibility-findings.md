# Accessibility Verification

## Testing methodology

Automated accessibility testing uses axe-core through Playwright
in a real Chromium browser.

The selected rule tags cover WCAG 2.0 and 2.1 Level A and AA
requirements supported by axe-core.

## Identified and resolved findings

### A01: Sold-out badge color contrast

- Severity: Serious.
- Rule: color-contrast.
- Cause: Insufficient contrast between the danger foreground
  and light danger background.
- Resolution: Darkened the semantic danger color from
  #dc2626 to #b91c1c.

### A02: Home page description color contrast

- Severity: Serious.
- Rule: color-contrast.
- Original contrast ratio: 4.32:1.
- Required contrast ratio: 4.5:1.
- Resolution: Darkened the semantic muted text color from
  #71717a to #52525b.

### A03: Accessible button name mismatch

- Severity: Serious.
- Rule: label-content-name-mismatch.
- Cause: Disabled booking buttons displayed "Sold out"
  while retaining the accessible name "Book tickets for...".
- Resolution: Accessible names now reflect event availability
  and include the visible button label.

## Keyboard verification

- Opening a booking dialog using the keyboard.
- Closing a dialog using Escape.
- Restoring focus to the original booking button.
- Checking that keyboard focus does not move to background controls.

## Responsive verification

Tested viewport sizes:

- Mobile: 375 x 812.
- Tablet: 768 x 1024.
- Desktop: 1440 x 900.

Customer catalogue, administrator event management and modal
interactions were verified at relevant viewport sizes.

## Results

- Automated accessibility scans: 9 passed.
- Keyboard accessibility tests: 2 passed.
- Responsive layout tests: 8 passed.
- Original accessibility violations resolved: 3.
- Accessibility rules disabled: 0.

## Limitations

Automated accessibility scans do not establish complete WCAG
conformance. Comprehensive assistive technology testing,
manual accessibility evaluation and additional browser
engines remain outside the current verification scope.
