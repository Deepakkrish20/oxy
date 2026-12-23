export function CubeLogo({
  size = 'md',
  showWordmark = false,
  inverted = false,
  className = '',
}) {
  const sizes = {
    xs: 'h-6 w-6',
    sm: 'h-7 w-7',
    md: 'h-8 w-8',
    lg: 'h-11 w-11',
  };

  const textSizes = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  };

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        className={`${sizes[size] || sizes.md} shrink-0 drop-shadow-xs`}
        fill="none"
        aria-hidden="true"
      >
        <polygon
          points="18,3 31,10.5 18,18 5,10.5"
          className={inverted ? 'fill-[#93c5fd]' : 'fill-[#3b82f6] dark:fill-[#60a5fa]'}
        />
        <polygon
          points="5,10.5 18,18 18,33 5,25.5"
          className={inverted ? 'fill-[#3b82f6]' : 'fill-[#2563eb] dark:fill-[#3b82f6]'}
        />
        <polygon
          points="31,10.5 31,25.5 18,33 18,18"
          className={inverted ? 'fill-[#1d4ed8]' : 'fill-[#1e3a8a] dark:fill-[#1d4ed8]'}
        />
        <polygon
          points="18,7 26.5,11.9 18,16.8 9.5,11.9"
          className="fill-white/30 dark:fill-white/25"
        />
      </svg>

      {showWordmark && (
        <span
          className={`${textSizes[size] || textSizes.md} font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-[var(--text-05)]'
          }`}
        >
          cube
        </span>
      )}
    </span>
  );
}
