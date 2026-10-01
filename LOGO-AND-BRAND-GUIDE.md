# Brand colors and logo slot

The interface colors have been updated to match the supplied reference image:

- Primary navy: `#123F78`
- Cyan accent: `#16BAC6`
- Light grey background: `#E1E4E7`
- Muted grey text: `#68747E`
- White cards: `#FFFFFF`

## Replace the logo

The site loads the SVG logo from `public/brand/logo.svg` in the marketing header and desktop sidebar. Replace that file with your own logo SVG, keeping the same filename (`logo.svg`). You do not need to change the React/Next.js code.

Recommended SVG canvas/viewBox: **360 × 100** (3.6:1 aspect ratio). The logo is displayed at approximately **180 × 50 CSS pixels** on the site and scales responsively. Keep the logo artwork within the viewBox and use a transparent background. If your logo has a different aspect ratio, adjust the displayed width in `components/ui/Sidebar.tsx` and `app/(marketing)/layout.tsx` to suit it.

The current SVG is only a replaceable placeholder, not a final brand logo.
