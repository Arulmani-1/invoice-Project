import React, { useState, useRef, useEffect } from "react";

interface Props {
  value: string;
  onChange: (date: string) => void;
  className?: string;
  placeholder?: string;  // New: For Vendors polish
}

const TailwindDatePicker: React.FC<Props> = ({ value, onChange, className, placeholder = "Select date" }) => {
  const [open, setOpen] = useState(false);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  // format date UI → DD-MM-YYYY
  const formatDateToDDMMYYYY = (input: string) => {
    if (!input) return "";
    const [y, m, d] = input.split("-");
    return `${d}-${m}-${y}`;
  };

  useEffect(() => {
    if (open && hiddenInputRef.current) {
      hiddenInputRef.current.focus();  // Trigger picker
      if (hiddenInputRef.current.showPicker) {
        hiddenInputRef.current.showPicker();  // Explicit open (modern browsers)
      }
    }
  }, [open]);

  return (
    <div className="relative">
      {/* text box UI */}
      <input
        readOnly
        value={value ? formatDateToDDMMYYYY(value) : ""}
        onClick={() => setOpen(!open)}
        placeholder={placeholder}
        className={`tw:w-full tw:h-10 tw:pl-10 tw:pr-3 tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-md tw:px-3 tw:cursor-pointer ${className || ""}`}
      />

      {/* icon */}
      <svg
        className="tw:absolute tw:left-3 tw:top-3 tw:h-4 tw:w-4 tw:text-gray-400 pointer-events-none"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7H3v12a2 2 0 002 2z"
        />
      </svg>

      {/* hidden real date input */}
      {open && (
        <input
          ref={hiddenInputRef}
          type="date"
          value={value}
          onChange={(e) => {
            onChange(e.target.value); // return YYYY-MM-DD to parent
            setOpen(false);
          }}
          className="tw:absolute tw:z-50 tw:top-0 tw:left-0 tw:opacity-0 tw:h-10 tw:w-full cursor-pointer"
        />
      )}
    </div>
  );
};

export default TailwindDatePicker;