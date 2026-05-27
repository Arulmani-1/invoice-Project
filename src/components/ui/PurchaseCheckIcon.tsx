export function PurchaseCheckIcon({ className }: { className?: string }) {
  return (
    <svg
      width={"28px"}
      height={"28px"}
      viewBox="6 0 55 55"
      fill="currentColor"
      className={className}
    >
      <path d="M8 8h6l6 28h28l6-18H20" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="26" cy="50" r="4" />
      <circle cx="48" cy="50" r="4" />
      <path
        d="M42 8a14 14 0 1 1-9.9 4.1 14 14 0 0 1 9.9-4.1zm-3.5 17.8-4.9-4.8-2.1 2.1 7 7 11-11-2.1-2.1-8.9 8.8z"
        fill="currentColor"
      />
    </svg>
  );
}

