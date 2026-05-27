// components/BarsLoader.tsx
import { cn } from '../../lib/utils';

interface BarsLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function BarsLoader({
  size = 'sm',
  className
}: BarsLoaderProps) {
  return (
    <>
      <style>{`
        @keyframes bars-smooth-bounce {
          0%   { transform: scaleY(0.2); }
          25%  { transform: scaleY(1); }
          50%  { transform: scaleY(0.4); }
          75%  { transform: scaleY(0.9); }
          100% { transform: scaleY(0.2); }
        }
      `}</style>

      <div
        className={cn(
          'tw:flex tw:items-center tw:justify-center tw:gap-1.5',
          size === 'sm' && 'tw:h-12',
          size === 'md' && 'tw:h-20',
          size === 'lg' && 'tw:h-28',
          className
        )}
      >
        {[0, -0.25, -0.35, -0.45, -0.55].map((delay, i) => (
          <div
            key={i}
            className={cn(
              'tw:w-1 tw:origin-center tw:rounded-full transition-all',
              size === 'sm' && 'tw:h-8',
              size === 'md' && 'tw:h-14',
              size === 'lg' && 'tw:h-20',
              i === 0 && 'tw:bg-orange-500',
              i === 1 && 'tw:bg-orange-500',
              i === 2 && 'tw:bg-orange-500',
              i === 3 && 'tw:bg-orange-500',
              i === 4 && 'tw:bg-orange-500'
            )}
            style={{
              animation: `bars-smooth-bounce 1.2s cubic-bezier(.36,.07,.19,.97) infinite`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
