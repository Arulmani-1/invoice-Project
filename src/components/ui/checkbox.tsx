import React from "react";
import { CheckIcon, Minus } from "lucide-react"; 
import { cn } from "../../lib/utils"; // Assuming you have a utility for merging class names

// Updated Props Interface
export interface CustomCheckboxProps extends React.ComponentPropsWithoutRef<'button'> {
  checked: boolean; // true or false (The prop name is often kept simple)
  onCheckedChange?: (checked: boolean) => void;
  indeterminate?: boolean; // Explicitly passed for the three-state behavior
  className?: string;
}

export function CustomCheckbox({ 
  checked, 
  onCheckedChange, 
  indeterminate,
  className, 
  ...props 
}: CustomCheckboxProps) {
  
  const isChecked = checked;
  const isIndeterminate = indeterminate === true;

  // Handle click event
  const handleClick = () => {
    if (onCheckedChange) {
      // If indeterminate, clicking usually changes it to 'checked' (true)
      // Otherwise, toggle the current checked state
      onCheckedChange(isIndeterminate ? true : !isChecked);
    }
  };

  return (
    <button
      type="button"
      role="checkbox" // ARIA role for accessibility
      aria-checked={isIndeterminate ? "mixed" : isChecked} // 'mixed' for indeterminate
      onClick={handleClick}
      // Merge custom Tailwind classes with external classes
      className={cn(
        "tw:flex tw:items-center tw:justify-center tw:h-5 tw:w-5 tw:rounded-sm tw:border-2 tw:transition-all tw:cursor-pointer tw:ring-offset-2 tw:ring-offset-background tw:focus-visible:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:ring-indigo-500",
        
        // Conditional Styling based on state
        isIndeterminate || isChecked
          ? "tw:bg-indigo-600 tw:border-indigo-600 tw:text-white"
          : "tw:bg-transparent tw:border-gray-500 tw:dark:border-gray-300",
        
        className
      )}
      {...props}
    >
      {/* Icon Display: Indeterminate > Checked > Unchecked */}
      {isIndeterminate ? (
        <Minus className="tw:w-3.5 tw:h-3.5 tw:text-white" strokeWidth={3} />
      ) : isChecked ? (
        <CheckIcon className="tw:w-3.5 tw:h-3.5 tw:text-white" strokeWidth={3} />
      ) : null}
    </button>
  );
}