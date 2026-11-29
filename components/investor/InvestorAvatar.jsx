'use client';
import React from 'react';

const avatarColors = ['#1B4332', '#145A46', '#2D6A4F', '#3A5A40', '#4A4E69', '#5C4D3C'];

export function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export default function InvestorAvatar({
  name,
  image,
  className = 'w-14 h-14',
  textClassName = 'text-lg',
}) {
  const colorIndex = String(name || '')
    .split('')
    .reduce((total, char) => total + char.charCodeAt(0), 0) % avatarColors.length;

  return (
    <div
      className={`overflow-hidden border-2 border-emerald/40 shadow-sm shrink-0 flex items-center justify-center font-bold text-white ${className}`}
      style={{ backgroundColor: avatarColors[colorIndex] }}
      aria-hidden={image ? undefined : true}
    >
      {image ? (
        <img src={image} alt={name || 'Investor'} className="w-full h-full object-cover" />
      ) : (
        <span className={textClassName}>{getInitials(name) || 'IN'}</span>
      )}
    </div>
  );
}
