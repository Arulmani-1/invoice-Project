
import { cn } from "../../lib/utils";

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
};

export function CustomToggle({ checked, onChange, className }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "tw:relative tw:w-10 tw:h-5 tw:rounded-full tw:flex tw:items-center tw:transition-all tw:border tw:border-transparent",
        checked
          ? "tw:bg-indigo-600"
          : "tw:bg-gray-400 dark:tw:bg-gray-600",
        className
      )}
    >
      <span
        className={cn(
          "tw:absolute tw:h-4 tw:w-4 tw:bg-white tw:rounded-full tw:shadow-md tw:transition-transform",
          checked
            ? "tw:translate-x-5"
            : "tw:translate-x-1"
        )}
      />
    </button>
  );
}
