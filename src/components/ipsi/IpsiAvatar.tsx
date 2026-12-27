import React from 'react';

// IPSI's face. The artwork is the official IPSI character (public/ipsi), shown on a warm orange glow
// so it looks the same on both the dark and the cream theme.

interface IpsiAvatarProps {
  size?: number;
  className?: string;
  /** A soft orange ring around the avatar */
  ring?: boolean;
}

export const IpsiAvatar: React.FC<IpsiAvatarProps> = ({ size = 36, className = '', ring = true }) => (
  <span
    style={{ width: size, height: size }}
    className={`relative inline-block shrink-0 ipsi-face overflow-hidden rounded-full bg-gradient-to-b from-[#d9e5ff] to-[#93abe6] ${
      ring ? 'ring-2 ring-accent/50' : ''
    } ${className}`}
  >
    <img
      src="/ipsi/ipsi-avatar.webp"
      alt=""
      width={256}
      height={256}
      draggable={false}
      className="h-full w-full select-none object-cover"
    />
  </span>
);
