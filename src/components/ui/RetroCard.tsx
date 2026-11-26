import { ReactNode } from 'react';

interface RetroCardProps {
  children: ReactNode;
  className?: string;
  badgeBg?: string;
  animateHover?: boolean;
  onClick?: () => void;
}

export function RetroCard({
  children,
  className = '',
  badgeBg = 'bg-white',
  onClick,
}: RetroCardProps) {
  return (
    <div
      onClick={onClick}
      className={`relative rounded-3xl border-2 border-black ${badgeBg} p-6 shadow-[3px_3px_0px_0px_#000] overflow-hidden ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
