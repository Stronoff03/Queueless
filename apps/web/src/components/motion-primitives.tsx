'use client';

import React from 'react';
import { AnimatePresence, MotionConfig, motion, useInView, useReducedMotion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

/** Ultra-crisp, zero-overshoot spring for category underlines & pill capsules (~170ms) */
export const MICRO_TAB_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 38,
  mass: 0.7,
};

export const SNAPPY_SPRING = MICRO_TAB_SPRING;

export const FLAP_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 34,
  mass: 0.8,
};

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * QueueLess mark: a coral ticket (side notches, like the venue cards) holding a Q.
 * The Q's ring is a wait timer that is almost full — your turn is nearly here.
 * A light band sweeps across on hover.
 */
export function BrandLogo({
  size = 34,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ticketMask = `ql-ticket-${uid}`;
  const tileFill = `ql-tile-${uid}`;
  const shineFill = `ql-shine-${uid}`;

  return (
    <motion.span
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={MICRO_TAB_SPRING}
      className={`ql-logo inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 256 256"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={tileFill} x1="40" y1="0" x2="216" y2="256" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FF7352" />
            <stop offset="0.55" stopColor="#FF4D2E" />
            <stop offset="1" stopColor="#E63A1C" />
          </linearGradient>
          <linearGradient id={shineFill} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          {/* Rounded tile with a half-circle notch punched out of each side */}
          <mask id={ticketMask} maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256">
            <rect width="256" height="256" rx="62" fill="#fff" />
            <circle cx="0" cy="128" r="21" fill="#000" />
            <circle cx="256" cy="128" r="21" fill="#000" />
          </mask>
        </defs>

        <g mask={`url(#${ticketMask})`}>
          <rect width="256" height="256" fill={`url(#${tileFill})`} />
          {/* Soft top bevel */}
          <rect x="3" y="3" width="250" height="250" rx="59" stroke="#fff" strokeOpacity="0.2" strokeWidth="3" />
          {/* Hover shine */}
          <rect
            className="ql-logo-shine"
            x="-120"
            y="-60"
            width="90"
            height="376"
            fill={`url(#${shineFill})`}
            transform="rotate(20 128 128)"
          />
        </g>

        {/* Q ring as a wait timer: faint track, almost-complete progress arc */}
        <circle cx="124" cy="120" r="62" stroke="#fff" strokeOpacity="0.32" strokeWidth="24" />
        <path
          d="M124 58A62 62 0 1 1 70.3 89"
          stroke="#fff"
          strokeWidth="24"
          strokeLinecap="round"
        />
        {/* Short, flat Q tail */}
        <path d="M150 150L198 178" stroke="#fff" strokeWidth="24" strokeLinecap="round" />
      </svg>
    </motion.span>
  );
}

/**
 * Reusable subtle animated tab strip (Klook / Airbnb / Square style).
 * Supports 'underline' (gliding coral bottom rule) and 'pill' (gliding soft capsule).
 */
export function AnimatedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  variant = 'underline',
  className = '',
}: {
  items: { value: T; label: string; badge?: number | string; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  variant?: 'underline' | 'pill';
  className?: string;
}) {
  if (variant === 'pill') {
    return (
      <div
        className={`inline-flex items-center gap-1 rounded-full p-1 ${className}`}
        style={{ backgroundColor: 'var(--ql-bg-subtle)' }}
        role="tablist"
      >
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.value)}
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors"
              style={{
                color: active ? 'var(--ql-text-primary)' : 'var(--ql-text-secondary)',
              }}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={MICRO_TAB_SPRING}
                  className="absolute inset-0 rounded-full"
                  style={{
                    backgroundColor: 'var(--ql-bg-surface)',
                    boxShadow: '0 1px 4px rgba(23,20,18,0.08)',
                  }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {item.icon}
                {item.label}
                {item.badge !== undefined && (
                  <span
                    className="rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px]"
                    style={{
                      backgroundColor: active ? 'var(--ql-accent-soft)' : 'transparent',
                      color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-muted)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`ql-no-scrollbar flex items-center gap-4 overflow-x-auto border-b pr-3 ${className}`}
      style={{ borderColor: 'var(--ql-border-subtle)' }}
      role="tablist"
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className="relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 pb-3 pt-1 text-sm font-semibold transition-colors"
            style={{
              color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-secondary)',
            }}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className="rounded-full px-1.5 py-0.5 font-mono-tabular text-[11px]"
                style={{
                  backgroundColor: active ? 'var(--ql-accent-soft)' : 'var(--ql-bg-subtle)',
                  color: active ? 'var(--ql-accent-primary)' : 'var(--ql-text-muted)',
                }}
              >
                {item.badge}
              </span>
            )}
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={MICRO_TAB_SPRING}
                className="absolute inset-x-0 -bottom-px h-[2.5px] rounded-full"
                style={{ backgroundColor: 'var(--ql-accent-primary)' }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Clean tabular ticket code with subtle 6px vertical fade-slide transition when numbers update.
 */
export function SplitFlapCode({
  code,
  size = 'md',
  surface = 'auto',
}: {
  code: string;
  size?: 'sm' | 'md' | 'lg' | 'tv';
  surface?: 'auto' | 'dark';
}) {
  const chars = code.split('');

  const sizeClasses: Record<typeof size, string> = {
    sm: 'h-8 min-w-6 px-1.5 text-sm rounded-lg',
    md: 'h-12 min-w-9 px-2 text-2xl rounded-xl',
    lg: 'h-16 min-w-11 px-2.5 text-4xl rounded-xl',
    tv: 'h-24 min-w-16 px-4 text-6xl xl:h-28 xl:min-w-20 xl:text-7xl rounded-2xl',
  };

  const isDarkTile = surface === 'dark';

  return (
    <div className="inline-flex items-center gap-1" aria-label={code}>
      {chars.map((char, index) => {
        if (char === '-') {
          return (
            <span
              key={`sep-${index}`}
              className="px-0.5 font-mono-tabular font-bold"
              style={{
                color: isDarkTile ? '#8C857D' : 'var(--ql-text-muted)',
                fontSize: size === 'tv' ? '2.5rem' : size === 'lg' ? '1.75rem' : '1.125rem',
              }}
            >
              –
            </span>
          );
        }

        return (
          <div
            key={`slot-${index}`}
            className={`relative inline-flex items-center justify-center overflow-hidden border font-mono-tabular font-bold select-none ${sizeClasses[size]}`}
            style={{
              backgroundColor: isDarkTile ? '#1F1B18' : 'var(--ql-bg-subtle)',
              borderColor: isDarkTile ? '#38302B' : 'var(--ql-border-subtle)',
              color: isDarkTile ? '#FAF8F5' : 'var(--ql-text-primary)',
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${index}-${char}`}
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 6, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1], delay: index * 0.018 }}
                className="inline-block"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Odometer-style number: when a live value changes, only the digits that changed
 * roll in from above. No animation on first render.
 */
export function RollingNumber({ value, className = '' }: { value: number | string; className?: string }) {
  const chars = String(value).split('');
  return (
    <span className={`inline-flex overflow-hidden tabular-nums ${className}`}>
      {chars.map((char, index) => (
        // Key by position from the right so units stay aligned when the length changes.
        <span key={chars.length - index} className="relative inline-block">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={char}
              initial={{ y: '-90%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '90%', opacity: 0 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="inline-block"
            >
              {char}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/**
 * Text that seeps onto the page like ink on paper: an SVG filter (blur → noise
 * displacement → alpha threshold) whose blur and displacement shrink to zero. Once the
 * ink has settled the filter is removed, so the resting text is crisp, not rasterised.
 * Plays once when scrolled into view; click to let it bleed again.
 */
export function InkBleedText({
  children,
  as: Tag = 'span',
  className = '',
  duration = 2.6,
}: {
  children: React.ReactNode;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  duration?: number;
}) {
  const filterId = `ql-ink-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const textRef = React.useRef<HTMLElement>(null);
  const blurRef = React.useRef<SVGFEGaussianBlurElement>(null);
  const dispRef = React.useRef<SVGFEDisplacementMapElement>(null);
  const inView = useInView(textRef, { once: true, amount: 0.6 });
  const reduceMotion = useReducedMotion();
  const [run, setRun] = React.useState(0);
  const [settled, setSettled] = React.useState(false);

  const START_BLUR = 11;
  const START_DISP = 44;

  React.useEffect(() => {
    if (!inView || reduceMotion) return;
    const blur = blurRef.current;
    const disp = dispRef.current;
    if (!blur || !disp) return;

    let frame = 0;
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - startedAt) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - t, 3);
      blur.setAttribute('stdDeviation', (START_BLUR * (1 - eased)).toFixed(2));
      disp.setAttribute('scale', (START_DISP * (1 - eased)).toFixed(1));
      if (t < 1) frame = requestAnimationFrame(step);
      else setSettled(true);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduceMotion, run, duration]);

  return (
    <>
      <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden focusable="false">
        <defs>
          <filter id={filterId} x="-10%" y="-30%" width="120%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="noise" />
            <feGaussianBlur ref={blurRef} in="SourceGraphic" stdDeviation={START_BLUR} result="blur" />
            <feDisplacementMap
              ref={dispRef}
              in="blur"
              in2="noise"
              scale={START_DISP}
              xChannelSelector="R"
              yChannelSelector="G"
              result="spread"
            />
            <feComponentTransfer in="spread">
              <feFuncA type="linear" slope="9" intercept="-3.4" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <Tag
        ref={textRef as React.Ref<never>}
        className={`cursor-pointer ${className}`}
        style={reduceMotion || settled ? undefined : { filter: `url(#${filterId})` }}
        onClick={() => {
          blurRef.current?.setAttribute('stdDeviation', String(START_BLUR));
          dispRef.current?.setAttribute('scale', String(START_DISP));
          setSettled(false);
          setRun((n) => n + 1);
        }}
      >
        {children}
      </Tag>
    </>
  );
}

/**
 * Words that rise out of the ground one after another: each word sits in its own clipping
 * box and starts fully below that box's floor, so it is invisible until it slides up into
 * place. The extra bottom padding (cancelled by a negative margin) keeps descenders such as
 * "p" and "k" from being cut off. Screen readers get the sentence once via aria-label.
 */
export function RiseInWords({
  words,
  as: Tag = 'h1',
  className = '',
  delay = 0.1,
  stagger = 0.08,
}: {
  words: { text: string; style?: React.CSSProperties }[];
  as?: 'h1' | 'h2' | 'p';
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const sentence = words.map((w) => w.text).join(' ');
  return (
    <Tag className={className} aria-label={sentence}>
      {words.map((word, index) => (
        <React.Fragment key={`${word.text}-${index}`}>
          <span
            aria-hidden
            className="inline-block overflow-hidden align-bottom"
            style={{ paddingBottom: '0.14em', marginBottom: '-0.14em' }}
          >
            <motion.span
              className="inline-block"
              style={word.style}
              initial={{ y: '115%' }}
              animate={{ y: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1], delay: delay + index * stagger }}
            >
              {word.text}
            </motion.span>
          </span>
          {index < words.length - 1 && ' '}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/**
 * Themed dropdown that replaces a native <select>: the list unfolds softly from the
 * trigger and its options settle in one after another. Keyboard: arrows, Enter, Escape.
 */
export function SoftSelect<T extends string>({
  value,
  options,
  onChange,
  className = '',
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [highlight, setHighlight] = React.useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const listId = `ql-select-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const current = options.find((o) => o.value === value);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const openList = () => {
    setHighlight(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((i) => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(highlight);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openList())}
        className="ql-select-trigger flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold"
        data-open={open || undefined}
      >
        <span className="truncate">{current?.label ?? ''}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={MICRO_TAB_SPRING}
          className="inline-flex shrink-0"
          style={{ color: 'var(--ql-text-muted)' }}
        >
          <ChevronDown className="h-4 w-4" strokeWidth={1.9} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-activedescendant={`${listId}-${highlight}`}
            initial={{ opacity: 0, y: -6, scaleY: 0.92, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, scaleY: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -4, scaleY: 0.96, filter: 'blur(2px)' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'top center' }}
            className="ql-select-list absolute inset-x-0 top-[calc(100%+6px)] z-50 p-1.5"
          >
            {options.map((option, index) => {
              const selected = option.value === value;
              const active = index === highlight;
              return (
                <motion.li
                  key={option.value}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1], delay: 0.04 + index * 0.035 }}
                  onPointerEnter={() => setHighlight(index)}
                  onClick={() => choose(index)}
                  className="relative flex cursor-pointer items-center justify-between gap-2 rounded-[9px] px-3 py-2 text-xs font-semibold"
                  style={{ color: selected ? 'var(--ql-accent-primary)' : 'var(--ql-text-primary)' }}
                >
                  {active && (
                    <motion.span
                      layoutId={`${listId}-hover`}
                      transition={MICRO_TAB_SPRING}
                      className="absolute inset-0 -z-10 rounded-[9px]"
                      style={{ backgroundColor: 'var(--ql-bg-subtle)' }}
                    />
                  )}
                  <span className="truncate">{option.label}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />}
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Wraps a stroke icon (lucide) and draws it from nothing, stroke by stroke, whenever
 * `play` turns true — e.g. when its menu item becomes the selected one.
 */
export function DrawOnIcon({
  icon: Icon,
  play,
  className = '',
  strokeWidth,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  play: boolean;
  className?: string;
  strokeWidth?: number;
}) {
  const wrapRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (!play) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const svg = wrapRef.current?.querySelector('svg');
    if (!svg) return;

    const strokes = svg.querySelectorAll<SVGGeometryElement>(
      'path, line, polyline, polygon, circle, rect, ellipse',
    );
    // Stagger the strokes so the icon is sketched in a few quick moves.
    const step = Math.min(90, 420 / Math.max(strokes.length, 1));
    const animations = Array.from(strokes).map((el, i) => {
      el.setAttribute('pathLength', '1');
      return el.animate(
        [
          { strokeDasharray: '1 2', strokeDashoffset: 1.001 },
          { strokeDasharray: '1 2', strokeDashoffset: 0 },
        ],
        {
          duration: 520,
          delay: i * step,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          fill: 'backwards',
        },
      );
    });
    return () => animations.forEach((a) => a.cancel());
  }, [play]);

  return (
    <span ref={wrapRef} className="inline-flex shrink-0">
      <Icon className={className} strokeWidth={strokeWidth} />
    </span>
  );
}

/**
 * Subtle live status indicator dot (Emerald by default).
 */
export function LivePulseDot({ active = true, color = '#10B981' }: { active?: boolean; color?: string }) {
  return (
    <span className="relative inline-flex h-2 w-2 items-center justify-center">
      {active && (
        <motion.span
          aria-hidden
          className="absolute inline-flex h-full w-full rounded-full"
          style={{ backgroundColor: color }}
          animate={{ scale: [1, 2.05], opacity: [0.5, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <span
        className="relative inline-flex h-2 w-2 rounded-full"
        style={{ backgroundColor: active ? color : '#A8A096' }}
      />
    </span>
  );
}

/**
 * Clean animated clock icon for pending appointment / wait confirmations:
 * smoothly sweeping minute & hour hands with a gentle outer ring breath.
 */
export function AnimatedPendingClock({ size = 34 }: { size?: number }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { scale: 0.84, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={MICRO_TAB_SPRING}
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {!reduceMotion && (
        <motion.span
          className="pointer-events-none absolute -inset-2 rounded-full border"
          style={{ borderColor: 'currentColor' }}
          animate={{ scale: [0.92, 1.24], opacity: [0.32, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="2.3" />
        {/* Hour hand */}
        <motion.line
          x1="18"
          y1="18"
          x2="18"
          y2="11.5"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          style={{ transformOrigin: '18px 18px' }}
          animate={reduceMotion ? undefined : { rotate: [120, 480] }}
          transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        />
        {/* Minute hand */}
        <motion.line
          x1="18"
          y1="18"
          x2="18"
          y2="8.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          style={{ transformOrigin: '18px 18px' }}
          animate={reduceMotion ? undefined : { rotate: [0, 360] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
        />
        <circle cx="18" cy="18" r="1.6" fill="currentColor" />
      </svg>
    </motion.div>
  );
}

/**
 * Tactile pill button with subtle 0.985 press scale.
 */
export function TactileButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof motion.button> & {
  variant?: 'primary' | 'ink' | 'secondary' | 'soft';
}) {
  const base =
    variant === 'primary'
      ? 'ql-btn-primary'
      : variant === 'ink'
        ? 'ql-btn-ink'
        : variant === 'soft'
          ? 'ql-btn-soft'
          : 'ql-btn-secondary';

  return (
    <motion.button
      whileTap={{ scale: 0.985 }}
      transition={MICRO_TAB_SPRING}
      className={`${base} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}
