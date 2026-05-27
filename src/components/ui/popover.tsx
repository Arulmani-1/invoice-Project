import React, { useState, useRef, useEffect } from "react";
import { cn } from "../../lib/utils";

type CustomPopoverProps = {
  trigger: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  placement?: "top" | "bottom" | "left" | "right";
  openOn?: "hover" | "click"; // default: hover
};

export function CustomPopover({
  trigger,
  children,
  className,
  placement = "bottom",
  openOn = "hover",
}: CustomPopoverProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const positionClasses = {
    bottom: "tw:top-full tw:mt-2 tw:left-1/2 tw:-translate-x-1/2",
    top: "tw:bottom-full tw:mb-2 tw:left-1/2 tw:-translate-x-1/2",
    left: "tw:right-full tw:mr-2 tw:top-1/2 tw:-translate-y-1/2",
    right: "tw:left-full tw:ml-2 tw:top-1/2 tw:-translate-y-1/2",
  };

  const triggerProps =
    openOn === "hover"
      ? {
          onMouseEnter: () => setOpen(true),
          onMouseLeave: () => setOpen(false),
          onFocus: () => setOpen(true),
          onBlur: () => setOpen(false),
        }
      : { onClick: () => setOpen((o) => !o) };

  return (
    <div className="tw:relative tw:inline-block" ref={ref}>
      {/* Trigger */}
      <div className="tw:cursor-pointer tw:select-none" {...triggerProps}>
        {trigger}
      </div>

      {/* Content */}
      {open && (
        <div
          className={cn(
            "tw:absolute tw:z-[100] tw:min-w-[80px] tw:bg-white tw:dark:bg-gray-800 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:rounded-md tw:px-2 tw:py-1.5 tw:shadow-lg tw:text-xs tw:animate-fadeIn",
            positionClasses[placement],
            className
          )}
          // keep open while hovering content (for hover mode)
          onMouseEnter={() => openOn === "hover" && setOpen(true)}
          onMouseLeave={() => openOn === "hover" && setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}
