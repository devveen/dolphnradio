/** Lucide icons the site uses, drawn with Lucide's own paths. */
import type { SVGProps } from "react";
type P = SVGProps<SVGSVGElement> & { strokeWidth?: number; size?: number };
function Icon({ children, strokeWidth = 2, size = 24, className, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={["lucide", className].filter(Boolean).join(" ")} aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}
export const Play = (p: P) => (<Icon {...p}><polygon points="6 3 20 12 6 21 6 3" /></Icon>);
export const Pause = (p: P) => (<Icon {...p}><rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" /></Icon>);
export const Menu = (p: P) => (<Icon {...p}><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" /></Icon>);
export const X = (p: P) => (<Icon {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Icon>);
