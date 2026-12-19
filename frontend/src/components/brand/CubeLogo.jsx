export function CubeLogo({ size = 'md', showWordmark = false, className = '' }) {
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
          className="fill-[#6366f1] dark:fill-[#818cf8]"
        />
        <polygon
          points="5,10.5 18,18 18,33 5,25.5"
          className="fill-[#4f46e5] dark:fill-[#6366f1]"
        />
        <polygon
          points="31,10.5 31,25.5 18,33 18,18"
          className="fill-[#3730a3] dark:fill-[#4338ca]"
        />
        <polygon
          points="18,7 26.5,11.9 18,16.8 9.5,11.9"
          className="fill-white/25 dark:fill-white/20"
        />
      </svg>

      {showWordmark && (
        <span
          className={`${textSizes[size] || textSizes.md} font-bold tracking-tight text-[var(--text-05)]`}
        >
          cube
        </span>
      )}
    </span>
  );
}
