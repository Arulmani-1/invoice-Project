// footer.tsx
import * as React from "react";
import { cn } from "../../lib/utils";

// --------------------------
// <Footer>
// --------------------------
export interface FooterProps extends React.HTMLAttributes<HTMLElement> {}

export const Footer = React.forwardRef<HTMLElement, FooterProps>(
  ({ className, ...props }, ref) => (
    <footer
      ref={ref}
      className={cn("w-full tw:dark:bg-gray-700 tw:py-0", className)}
      {...props}
    />
  )
);
Footer.displayName = "Footer";

// --------------------------
// <FooterContent>
// --------------------------
export const FooterContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2 px-4",
      className
    )}
    {...props}
  />
));
FooterContent.displayName = "FooterContent";

// --------------------------
// <FooterText>
// --------------------------
export const FooterText = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-gray-600", className)}
    {...props}
  />
));
FooterText.displayName = "FooterText";
