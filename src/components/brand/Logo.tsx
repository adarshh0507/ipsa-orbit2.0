'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface LogoProps {
  variant?: 'horizontal' | 'compact' | 'icon' | 'sidebar' | 'login';
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
}

const sizeMap = {
  sm: { icon: 40, text: 'text-lg', tag: 'text-[10px]' },
  md: { icon: 48, text: 'text-xl', tag: 'text-xs' },
  lg: { icon: 60, text: 'text-2xl', tag: 'text-sm' },
  xl: { icon: 76, text: 'text-3xl', tag: 'text-base' },
};

function LogoMark({ size }: { size: number }) {
  return (
    <Image
      src="/brand/ipsa-orbit-logo.svg"
      alt="IPSA ORBIT emblem"
      width={size}
      height={size}
      className="logo-mark shrink-0"
    />
  );
}

export const Logo: React.FC<LogoProps> = ({ variant = 'horizontal', className = '', size = 'md', showTagline = true }) => {
  const { icon, text, tag } = sizeMap[size];

  if (variant === 'icon') {
    return (
      <Link href="/" aria-label="IPSA ORBIT home" className={`inline-flex items-center ${className}`}>
        <LogoMark size={icon} />
      </Link>
    );
  }

  return (
    <Link href="/" aria-label="IPSA ORBIT home" className={`inline-flex items-center gap-3 ${className}`}>
      <LogoMark size={icon} />
      <span className="flex flex-col leading-none">
        <span className={`font-display font-extrabold tracking-wide text-ink ${text}`}>IPSA</span>
        <span className={`font-display font-extrabold tracking-wide text-accent ${text}`}>ORBIT</span>
        {showTagline && <span className={`mt-1.5 font-medium tracking-wide text-muted ${tag}`}>Learn · Connect · Grow</span>}
      </span>
    </Link>
  );
};
