import type { ReactNode } from 'react';

export interface BadgeProps {
  mono?: boolean;
  tone?: 'neutral' | 'error' | 'success' | 'accent';
  className?: string;
  children: ReactNode;
}

export function Badge({
  mono = false,
  tone = 'neutral',
  className,
  children,
}: BadgeProps) {
  const classes = ['cf-badge', mono ? 'cf-text-mono' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} data-tone={tone}>
      {children}
    </span>
  );
}

