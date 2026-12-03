import { SocialLinks } from './SocialLinks'

/**
 * Social profiles pinned to the right edge of the viewport. Desktop and tablet
 * only, like the floating WhatsApp shortcut, so it never covers phone content.
 * WhatsApp is left out here because it already has its own floating button.
 */
export function FloatingSocialRail() {
  return (
    <aside
      aria-label="Hypernet on social media"
      className="night fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 rounded-full border border-hairline bg-panel/90 p-1 shadow-[0_12px_30px_-10px_rgb(0_0_0/0.5)] backdrop-blur sm:block sm:right-4"
    >
      <SocialLinks className="ml-0 flex-col flex-nowrap gap-0.5" />
    </aside>
  )
}
