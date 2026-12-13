/**
 * The site's icons, drawn from Rune Icons (runeicons.com, Apache-2.0). Each icon is exported
 * under the name the site already used for it, so a page only changes its import line.
 * ICON_STYLE picks the drawing; an icon with no drawing in that style falls back to the outline.
 */
import type { CSSProperties, SVGProps } from "react";
import { cn } from "@/app/lib/utils";
import { RUNE, type RuneVariant } from "./rune-data";
import { ICON_STYLE } from "./style";

export { ICON_STYLE };

type Props = Omit<SVGProps<SVGSVGElement>, "dangerouslySetInnerHTML" | "children"> & {
  size?: number | string;
  strokeWidth?: number | string;
  /** Draw this icon in another style than the site's, e.g. "fill" for a star that's on. */
  variant?: RuneVariant;
};

export type IconComponent = ((p: Props) => React.JSX.Element) & { displayName?: string };
/** Kept so code typed against the old icon set still reads the same. */
export type LucideIcon = IconComponent;

export function RuneIcon({ name, size = 24, strokeWidth, variant, className, style, ...rest }: Props & { name: string }) {
  const icon = RUNE[name];
  const markup = icon[variant ?? ICON_STYLE] ?? icon.normal ?? "";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden
      {...rest}
      className={cn("ri", className)}
      style={strokeWidth != null ? ({ ...style, "--ri-sw": strokeWidth } as CSSProperties) : style}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

function make(name: string): IconComponent {
  const C = (p: Props) => <RuneIcon name={name} {...p} />;
  C.displayName = name;
  return C;
}

export const ArrowRight = make("ArrowRight");
export const X = make("X");
export const Search = make("Search");
export const ArrowUpRight = make("ArrowUpRight");
export const Plus = make("Plus");
export const Minus = make("Minus");
export const ChevronRight = make("ChevronRight");
export const ChevronLeft = make("ChevronLeft");
export const ChevronDown = make("ChevronDown");
export const Check = make("Check");
export const ArrowDownLeft = make("ArrowDownLeft");
export const Wallet = make("Wallet");
export const Vibrate = make("Vibrate");
export const User = make("User");
export const TrendingUp = make("TrendingUp");
export const Sun = make("Sun");
export const Moon = make("Moon");
export const Monitor = make("Monitor");
export const Star = make("Star");
export const SquareTerminal = make("SquareTerminal");
export const ShieldCheck = make("ShieldCheck");
export const ShieldAlert = make("ShieldAlert");
export const Settings = make("Settings");
export const Plug = make("Plug");
export const Palette = make("Palette");
export const LogOut = make("LogOut");
export const Laptop = make("Laptop");
export const History = make("History");
export const Download = make("Download");
export const Copy = make("Copy");
export const Clock = make("Clock");
export const CircleAlert = make("CircleAlert");
export const ChartSpline = make("ChartSpline");
export const ChartCandlestick = make("ChartCandlestick");
export const Bot = make("Bot");
export const Ban = make("Ban");
export const AppWindow = make("AppWindow");
export const Share = make("Share");
// Filing kinds on the stock page.
export const ChartColumn = make("ChartColumn");
export const Users = make("Users");
export const Mic = make("Mic");
export const Presentation = make("Presentation");
export const UserRound = make("UserRound");
export const Coins = make("Coins");
export const Newspaper = make("Newspaper");
export const Vote = make("Vote");
export const Briefcase = make("Briefcase");
export const BadgeCheck = make("BadgeCheck");
export const Layers = make("Layers");
export const RefreshCcw = make("RefreshCcw");
export const MessageCircleQuestion = make("MessageCircleQuestion");
export const ChartPie = make("ChartPie");
export const FileText = make("FileText");
