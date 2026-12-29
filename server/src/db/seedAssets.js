import fs from 'fs';
import path from 'path';
import { config } from '../config.js';

const SVGS = {
  'backpack-black-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e2e8f0"/>
        <stop offset="100%" stop-color="#cbd5e1"/>
      </linearGradient>
    </defs>
    <rect width="600" height="420" fill="url(#bg)"/>
    <ellipse cx="300" cy="365" rx="115" ry="18" fill="#94a3b8" opacity="0.45"/>
    <path d="M250 112 C250 68, 350 68, 350 112" fill="none" stroke="#1e293b" stroke-width="16" stroke-linecap="round"/>
    <rect x="205" y="108" width="190" height="245" rx="44" fill="#111827"/>
    <rect x="225" y="128" width="150" height="190" rx="28" fill="#1f2937"/>
    <rect x="232" y="212" width="136" height="118" rx="20" fill="#0f172a"/>
    <rect x="255" y="226" width="90" height="6" rx="3" fill="#64748b"/>
    <rect x="260" y="156" width="80" height="20" rx="6" fill="#0d9488"/>
    <text x="300" y="170" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#f8fafc">WILDCRAFT</text>
    <rect x="190" y="228" width="18" height="90" rx="8" fill="#0f172a"/>
    <rect x="392" y="228" width="18" height="90" rx="8" fill="#0f172a"/>
  </svg>`,

  'backpack-black-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <defs>
      <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f1f5f9"/>
        <stop offset="100%" stop-color="#d6d3d1"/>
      </linearGradient>
    </defs>
    <rect width="600" height="420" fill="url(#bg2)"/>
    <rect x="0" y="325" width="600" height="95" fill="#d6c5b3"/>
    <ellipse cx="306" cy="360" rx="118" ry="16" fill="#78716c" opacity="0.4"/>
    <g transform="rotate(-4 300 230)">
      <path d="M252 118 C252 72, 348 72, 348 118" fill="none" stroke="#1e293b" stroke-width="15" stroke-linecap="round"/>
      <rect x="208" y="114" width="188" height="236" rx="42" fill="#0f172a"/>
      <rect x="228" y="134" width="148" height="184" rx="26" fill="#1e293b"/>
      <rect x="234" y="216" width="136" height="114" rx="18" fill="#111827"/>
      <rect x="256" y="232" width="92" height="6" rx="3" fill="#94a3b8"/>
      <rect x="262" y="160" width="76" height="20" rx="6" fill="#0d9488"/>
      <circle cx="348" cy="228" r="10" fill="#ea580c"/>
      <text x="300" y="174" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#f8fafc">WILDCRAFT</text>
      <rect x="193" y="232" width="18" height="84" rx="8" fill="#111827"/>
    </g>
  </svg>`,

  'wallet-brown-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#fef3c7"/>
    <ellipse cx="300" cy="315" rx="150" ry="20" fill="#92400e" opacity="0.22"/>
    <rect x="165" y="128" width="270" height="175" rx="22" fill="#78350f"/>
    <rect x="178" y="141" width="244" height="149" rx="16" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="6 5"/>
    <path d="M165 190 L435 190" stroke="#451a03" stroke-width="4"/>
    <rect x="360" y="182" width="84" height="62" rx="12" fill="#92400e" stroke="#451a03" stroke-width="3"/>
    <circle cx="386" cy="213" r="10" fill="#fbbf24"/>
    <text x="246" y="255" font-family="Georgia,serif" font-size="22" font-weight="bold" fill="#fde68a">FOSSIL</text>
  </svg>`,

  'wallet-brown-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#f3f4f6"/>
    <rect x="0" y="0" width="600" height="420" fill="#e7e5e4" opacity="0.5"/>
    <ellipse cx="304" cy="316" rx="145" ry="18" fill="#57534e" opacity="0.25"/>
    <g transform="rotate(5 300 215)">
      <rect x="168" y="132" width="264" height="168" rx="22" fill="#7c2d12"/>
      <rect x="180" y="144" width="240" height="144" rx="15" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 5"/>
      <rect x="356" y="184" width="82" height="58" rx="12" fill="#9a3412" stroke="#431407" stroke-width="3"/>
      <circle cx="382" cy="213" r="9" fill="#fbbf24"/>
      <text x="240" y="250" font-family="Georgia,serif" font-size="21" font-weight="bold" fill="#fed7aa">FOSSIL</text>
    </g>
  </svg>`,

  'earbuds-white-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#dbeafe"/>
    <ellipse cx="300" cy="318" rx="108" ry="16" fill="#1e3a8a" opacity="0.16"/>
    <rect x="210" y="128" width="180" height="182" rx="56" fill="#ffffff" stroke="#cbd5e1" stroke-width="4"/>
    <line x1="212" y1="196" x2="388" y2="196" stroke="#cbd5e1" stroke-width="3"/>
    <rect x="274" y="191" width="52" height="10" rx="5" fill="#94a3b8"/>
    <circle cx="300" cy="236" r="6" fill="#10b981"/>
    <text x="300" y="278" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#64748b">AirPods Pro Case</text>
  </svg>`,

  'idcard-campus.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#e0f2fe"/>
    <path d="M265 0 L285 112 L315 112 L335 0" fill="none" stroke="#0f2537" stroke-width="18"/>
    <rect x="278" y="96" width="44" height="24" rx="6" fill="#94a3b8"/>
    <rect x="195" y="114" width="210" height="260" rx="18" fill="#ffffff" stroke="#0284c7" stroke-width="4"/>
    <rect x="195" y="114" width="210" height="54" rx="14" fill="#0f2537"/>
    <text x="300" y="147" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="bold" fill="#38bdf8">UNIVERSITY ID</text>
    <circle cx="300" cy="222" r="36" fill="#cbd5e1"/>
    <rect x="234" y="276" width="132" height="16" rx="8" fill="#94a3b8"/>
    <rect x="252" y="306" width="96" height="12" rx="6" fill="#cbd5e1"/>
    <rect x="238" y="334" width="124" height="14" rx="4" fill="#e2e8f0"/>
  </svg>`,

  'keys-car-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#f1f5f9"/>
    <circle cx="245" cy="185" r="46" fill="none" stroke="#64748b" stroke-width="12"/>
    <rect x="278" y="160" width="106" height="68" rx="18" fill="#1e293b"/>
    <circle cx="312" cy="194" r="10" fill="#ef4444"/>
    <circle cx="348" cy="194" r="10" fill="#94a3b8"/>
    <rect x="382" y="184" width="66" height="18" rx="4" fill="#cbd5e1"/>
    <g transform="rotate(35 232 232)">
      <rect x="202" y="218" width="95" height="22" rx="4" fill="#94a3b8"/>
      <rect x="192" y="212" width="24" height="34" rx="6" fill="#0d9488"/>
    </g>
    <rect x="166" y="246" width="54" height="84" rx="12" fill="#ea580c"/>
    <text x="193" y="295" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#fff">KEY</text>
  </svg>`,

  'bottle-blue-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#ecfeff"/>
    <ellipse cx="300" cy="366" rx="70" ry="12" fill="#0e7490" opacity="0.2"/>
    <rect x="258" y="68" width="84" height="38" rx="10" fill="#0f2537"/>
    <rect x="242" y="106" width="116" height="252" rx="28" fill="#0284c7"/>
    <rect x="256" y="120" width="22" height="220" rx="11" fill="#38bdf8" opacity="0.55"/>
    <text x="300" y="242" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#e0f2fe" transform="rotate(-90 300 242)">HYDRO</text>
  </svg>`,

  'watch-silver-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#f8fafc"/>
    <rect x="262" y="48" width="76" height="104" rx="10" fill="#94a3b8"/>
    <rect x="262" y="268" width="76" height="104" rx="10" fill="#94a3b8"/>
    <circle cx="300" cy="210" r="88" fill="#64748b"/>
    <circle cx="300" cy="210" r="76" fill="#0f172a"/>
    <circle cx="300" cy="210" r="68" fill="#1e293b"/>
    <line x1="300" y1="210" x2="300" y2="162" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
    <line x1="300" y1="210" x2="342" y2="210" stroke="#0d9488" stroke-width="4" stroke-linecap="round"/>
    <circle cx="300" cy="210" r="6" fill="#f8fafc"/>
  </svg>`,

  'phone-returned.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#f0fdf4"/>
    <rect x="218" y="56" width="164" height="308" rx="30" fill="#1e293b"/>
    <rect x="230" y="68" width="140" height="284" rx="22" fill="#0d9488"/>
    <rect x="268" y="80" width="64" height="14" rx="7" fill="#0f172a"/>
    <circle cx="300" cy="210" r="38" fill="#ffffff" opacity="0.92"/>
    <path d="M282 210 L295 224 L320 196" fill="none" stroke="#0d9488" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="300" y="310" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="bold" fill="#ecfdf5">RETURNED</text>
  </svg>`,
};

export function ensureSeedAssets() {
  const seedDir = path.join(config.uploadsDir, 'seed');
  fs.mkdirSync(seedDir, { recursive: true });
  for (const [name, content] of Object.entries(SVGS)) {
    const filePath = path.join(seedDir, name);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, content, 'utf8');
    }
  }
}
