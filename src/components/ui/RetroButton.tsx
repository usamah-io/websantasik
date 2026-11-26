'use client';

import { ButtonHTMLAttributes, ReactNode } from 'react';

interface RetroButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function RetroButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled = false,
  ...props
}: RetroButtonProps) {
  const variantStyles = {
    primary: 'bg-amber-400 text-slate-950 hover:bg-amber-300 border-black',
    secondary: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 border-black',
    accent: 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 border-black',
    outline: 'bg-white text-slate-900 hover:bg-slate-100 border-black',
    danger: 'bg-rose-500 text-white hover:bg-rose-600 border-black',
  };

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-xs font-black rounded-xl border-2 shadow-[2px_2px_0px_0px_#000]',
    md: 'px-5 py-2.5 text-sm font-black rounded-2xl border-2 shadow-[3px_3px_0px_0px_#000]',
    lg: 'px-7 py-3.5 text-base font-black rounded-2xl border-2 shadow-[3px_3px_0px_0px_#000]',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 cursor-pointer font-sans disabled:opacity-60 disabled:cursor-not-allowed ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
