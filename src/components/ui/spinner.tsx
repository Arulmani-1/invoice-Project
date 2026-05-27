// components/Spinner.tsx
import { cn  } from '../../lib/utils'; // your existing cn/tw utility (shadcn-style)

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export default function Spinner({ size = 'md', className }: SpinnerProps = {}) {
  return (
    <div className={cn('tw:flex tw:items-center tw:justify-center', className)}>
      <div
        className={cn(
          'tw:relative tw:rounded-full tw:border-4 tw:border-transparent tw:border-t-blue-500 tw:animate-spin',
          size === 'sm' && 'tw:w-10 tw:h-10',
          size === 'md' && 'tw:w-16 tw:h-16',
          size === 'lg' && 'tw:w-20 tw:h-20',
          size === 'xl' && 'tw:w-28 tw:h-28'
        )}
      >
        <div
          className={cn(
            'tw:absolute tw:inset-0 tw:m-auto tw:rounded-full tw:border-4 tw:border-transparent tw:border-t-orange-500',
            size === 'sm' && 'tw:w-8 tw:h-8',
            size === 'md' && 'tw:w-12 tw:h-12',
            size === 'lg' && 'tw:w-16 tw:h-16',
            size === 'xl' && 'tw:w-22 tw:h-22'
          )}
          style={{ animation: 'spin 1.4s linear infinite reverse' }}
        />
      </div>
    </div>
  );
}