/**
 * The phone tab bar's icons, each drawn twice on a 24px grid: an outline for the other tabs
 * and a filled shape for the tab you're on. The tab bar stacks both and crossfades them, so
 * switching tabs never swaps an icon in a single frame.
 */
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinejoin: "round" } as const;

export const TAB_ICONS: Record<string, { outline: React.ReactNode; filled: React.ReactNode }> = {
  "/dashboard": {
    outline: <path {...STROKE} d="M3.5 10.2 12 3.5l8.5 6.7V19.5a1 1 0 0 1-1 1h-4.75v-5.5h-5.5v5.5H4.5a1 1 0 0 1-1-1z" />,
    filled: <path fill="currentColor" fillRule="evenodd" d="M2.8 10.2 12 2.6l9.2 7.6V19.6a1.6 1.6 0 0 1-1.6 1.6H4.4a1.6 1.6 0 0 1-1.6-1.6zM10 21.2v-5h4v5z" />,
  },
  "/stocks": {
    outline: (
      <>
        <circle {...STROKE} cx="12" cy="12" r="8.6" />
        <path {...STROKE} d="M15.3 8.7 13.5 13.5 8.7 15.3l1.8-4.8z" />
      </>
    ),
    filled: <path fill="currentColor" fillRule="evenodd" d="M12 2.6a9.4 9.4 0 1 1 0 18.8 9.4 9.4 0 0 1 0-18.8zM15.6 8.4l-5.4 2-2 5.2 5.4-2z" />,
  },
  "/portfolio": {
    outline: (
      <>
        <path {...STROKE} d="M20.4 12.8A8.5 8.5 0 1 1 11.2 3.6v9.2z" />
        <path {...STROKE} d="M14.4 3.5a8.6 8.6 0 0 1 6.1 6.1h-6.1z" />
      </>
    ),
    filled: (
      <>
        <path fill="currentColor" d="M21.2 12.8A9.3 9.3 0 1 1 11.2 2.8v10z" />
        <path fill="currentColor" d="M13.8 2.6a9.4 9.4 0 0 1 7.6 7.6h-7.6z" />
      </>
    ),
  },
  "/watchlist": {
    outline: <path {...STROKE} d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />,
    filled: (
      <path
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={0.6}
        strokeLinejoin="round"
        d="M12 2.8l2.9 5.8 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.8 3 1.1-6.4-4.6-4.5 6.4-.9z"
      />
    ),
  },
};
