import React from 'react';

export function BrandLogo({ light = false, size = 'md' }) {
  const iconDim = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} rounded-xl flex items-center justify-center shadow-sm ${
          light ? 'bg-teal text-white' : 'bg-navy text-white'
        }`}
      >
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M16 4C10.9 4 7 7.8 7 12.9C7 19.3 16 28 16 28C16 28 25 19.3 25 12.9C25 7.8 21.1 4 16 4Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="12.6" r="3.6" fill="#2DD4BF" />
          <path d="M22.5 5.5L25.5 2.5" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
      <div className="leading-none">
        <span className={`${textSize} font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
          FOUNDIT<span className="text-teal">!</span>
        </span>
      </div>
    </div>
  );
}
