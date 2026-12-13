import { useId } from "react";
import type { IconBaseProps } from "react-icons";

// Gemini's spark, the softened four-point shape Google serves on gemini.google
// (storage.googleapis.com/gweb-gemini-cdn). Google's colours blend across it as in the 2025 mark:
// red at the top, blue on the right, green below, yellow on the left.
const SPARK =
  "M58.6819 29.4195C53.6116 27.2369 49.1753 24.2426 45.3711 20.4403C41.5688 16.638 38.5745 12.1998 36.3919 7.12951C35.554 5.18629 34.8807 3.18883 34.3645 1.14087C34.1962 0.471311 33.5958 0 32.9057 0C32.2156 0 31.6152 0.471311 31.4469 1.14087C30.9307 3.18883 30.2574 5.18442 29.4195 7.12951C27.2369 12.1998 24.2426 16.638 20.4403 20.4403C16.638 24.2426 12.1998 27.2369 7.12951 29.4195C5.18629 30.2574 3.18883 30.9307 1.14087 31.4469C0.471311 31.6152 0 32.2156 0 32.9057C0 33.5958 0.471311 34.1962 1.14087 34.3645C3.18883 34.8807 5.18442 35.554 7.12951 36.3919C12.1998 38.5745 16.6361 41.5688 20.4403 45.3711C24.2444 49.1734 27.2369 53.6116 29.4195 58.6819C30.2574 60.6251 30.9307 62.6226 31.4469 64.6705C31.6152 65.3401 32.2156 65.8114 32.9057 65.8114C33.5958 65.8114 34.1962 65.3401 34.3645 64.6705C34.8807 62.6226 35.554 60.627 36.3919 58.6819C38.5745 53.6116 41.5688 49.1753 45.3711 45.3711C49.1734 41.5688 53.6116 38.5745 58.6819 36.3919C60.6251 35.554 62.6226 34.8807 64.6705 34.3645C65.3401 34.1962 65.8114 33.5958 65.8114 32.9057C65.8114 32.2156 65.3401 31.6152 64.6705 31.4469C62.6226 30.9307 60.627 30.2574 58.6819 29.4195Z";

export function GeminiIcon({
  size,
  style,
  className,
  title,
  ...rest
}: IconBaseProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 66 66"
      width={size ?? "1em"}
      height={size ?? "1em"}
      style={style}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      {...(rest as React.SVGProps<SVGSVGElement>)}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <clipPath id={`${id}c`}>
          <path d={SPARK} />
        </clipPath>
        <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="66" height="66" fill="#4285F4" />
        <g filter={`url(#${id}b)`}>
          <circle cx="33" cy="4" r="20" fill="#EA4335" />
          <circle cx="4" cy="33" r="20" fill="#FBBC04" />
          <circle cx="33" cy="64" r="20" fill="#34A853" />
          <circle cx="64" cy="33" r="22" fill="#4285F4" />
        </g>
      </g>
    </svg>
  );
}
