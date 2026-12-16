import React, { useEffect, useState } from 'react';
import { VisualMotif } from '../../types/marketplace';

interface ProductVisualProps {
  imageUrl?: string;
  motif: VisualMotif;
  alt: string;
  className?: string;
  aspectClass?: string;
  compact?: boolean;
}

const MOTIF_META: Record<
  VisualMotif,
  { bg: string; stroke: string; fill: string; label: string }
> = {
  sourdough: {
    bg: 'from-[#F5EDE1] to-[#EADBC6]',
    stroke: '#4A2E1B',
    fill: '#C47D3B',
    label: 'Stone-Hearth Loaf',
  },
  croissant: {
    bg: 'from-[#F6EFE4] to-[#EBD9BE]',
    stroke: '#4A2E1B',
    fill: '#C47D3B',
    label: 'Laminated Pastry',
  },
  cardamom: {
    bg: 'from-[#F4ECE0] to-[#E8D5BC]',
    stroke: '#3D2518',
    fill: '#B67237',
    label: 'Spiced Brioche',
  },
  cake: {
    bg: 'from-[#F7EFE6] to-[#EADAC8]',
    stroke: '#3D2518',
    fill: '#C47D3B',
    label: 'Patisserie Cake',
  },
  tart: {
    bg: 'from-[#F2E9DF] to-[#E2D0BE]',
    stroke: '#3D2518',
    fill: '#6E4730',
    label: 'Dark Couverture Tart',
  },
  focaccia: {
    bg: 'from-[#F4EFE4] to-[#E4DEC9]',
    stroke: '#3D2518',
    fill: '#5D6E48',
    label: 'Olive Oil Focaccia',
  },
  espresso: {
    bg: 'from-[#F3F2EF] to-[#E5E2DC]',
    stroke: '#2E2621',
    fill: '#7C583A',
    label: 'Small-Batch Roast',
  },
  pourover: {
    bg: 'from-[#F3F2EF] to-[#E5E2DC]',
    stroke: '#2E2621',
    fill: '#7F5A3F',
    label: 'Single-Origin Filter',
  },
  matcha: {
    bg: 'from-[#EFF2EE] to-[#E1E7DE]',
    stroke: '#283A2E',
    fill: '#4C7358',
    label: 'Custom Milled Flight',
  },
  bouquet: {
    bg: 'from-[#F2F4F0] to-[#E3E8DF]',
    stroke: '#2A3B2F',
    fill: '#567A60',
    label: 'Seasonal Botanicals',
  },
  wreath: {
    bg: 'from-[#F3F4F0] to-[#E4E7DC]',
    stroke: '#2D3A2D',
    fill: '#647A58',
    label: 'Preserved Botanicals',
  },
  vase: {
    bg: 'from-[#F4F3EE] to-[#E6E5DC]',
    stroke: '#2E3A30',
    fill: '#5E7C66',
    label: 'Stoneware Arrangement',
  },
  mug: {
    bg: 'from-[#F4F3F0] to-[#E7E4DD]',
    stroke: '#3A322B',
    fill: '#8E7358',
    label: 'Wheel-Thrown Clay',
  },
  candle: {
    bg: 'from-[#F6F4EC] to-[#EAE4D1]',
    stroke: '#4A3A1E',
    fill: '#B88D44',
    label: 'Raw Apiary Beeswax',
  },
  giftbox: {
    bg: 'from-[#F4F3EF] to-[#E6E4DD]',
    stroke: '#3A322B',
    fill: '#4C7358',
    label: 'Linen Gift Parcel',
  },
  linen: {
    bg: 'from-[#F5F4F0] to-[#E7E5DE]',
    stroke: '#2E312E',
    fill: '#5B7461',
    label: 'Woven Home Textiles',
  },
  cosmetics: {
    bg: 'from-[#FDF5F3] to-[#F5E4E1]',
    stroke: '#4A242D',
    fill: '#C65D6B',
    label: 'Botanical Beauty',
  },
  jewelry: {
    bg: 'from-[#FAF8F2] to-[#EFE8D6]',
    stroke: '#4C3D18',
    fill: '#A88E46',
    label: 'Handcrafted Jewelry',
  },
  clothing: {
    bg: 'from-[#F6F5F1] to-[#E8E5DC]',
    stroke: '#2B2926',
    fill: '#7E7261',
    label: 'Handloom Khadi',
  },
  pets: {
    bg: 'from-[#FFF8F2] to-[#F7E8D9]',
    stroke: '#3A2C25',
    fill: '#D96B43',
    label: 'Pet Care & Treats',
  },
  metalart: {
    bg: 'from-[#F7F4F4] to-[#EAE1E1]',
    stroke: '#3C1417',
    fill: '#7E1E24',
    label: 'Sculpted Metal Decor',
  },
  baby: {
    bg: 'from-[#F0F8FD] to-[#DDEEF9]',
    stroke: '#1E4662',
    fill: '#009EE0',
    label: 'Organic Baby Wear',
  },
};

function MotifIllustration({ motif }: { motif: VisualMotif }) {
  const m = MOTIF_META[motif];
  switch (motif) {
    case 'sourdough':
    case 'focaccia':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <ellipse cx="60" cy="64" rx="40" ry="11" fill={m.fill} fillOpacity="0.18" />
          <path
            d="M22 58C22 36 39 24 60 24C81 24 98 36 98 58C98 63 92 66 84 66H36C28 66 22 63 22 58Z"
            fill="#FBF7F0"
            stroke={m.stroke}
            strokeWidth="1.75"
          />
          <path d="M40 34C48 39 54 44 58 51" stroke={m.fill} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M58 29C65 34 71 41 75 49" stroke={m.fill} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M74 34C79 38 83 43 86 49" stroke={m.fill} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'croissant':
    case 'cardamom':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <ellipse cx="60" cy="64" rx="38" ry="10" fill={m.fill} fillOpacity="0.18" />
          <path
            d="M26 52C26 39 38 28 60 28C82 28 94 39 94 52C94 59 86 63 78 60C71 57 67 54 60 54C53 54 49 57 42 60C34 63 26 59 26 52Z"
            fill="#FBF7F0"
            stroke={m.stroke}
            strokeWidth="1.75"
          />
          <path d="M46 31C44 40 45 48 48 56" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M60 28V54" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M74 31C76 40 75 48 72 56" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'cake':
    case 'tart':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <path d="M32 68H88" stroke={m.stroke} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M54 68V74H66V68" stroke={m.stroke} strokeWidth="1.75" />
          <rect x="34" y="42" width="52" height="26" rx="2" fill="#FBF7F0" stroke={m.stroke} strokeWidth="1.75" />
          <rect x="44" y="25" width="32" height="17" rx="2" fill="#FBF7F0" stroke={m.stroke} strokeWidth="1.75" />
          <path
            d="M44 30C47 35 50 31 53 36C56 32 60 35 64 31C68 35 72 30 76 33"
            stroke={m.fill}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="60" cy="20" r="4" fill={m.fill} fillOpacity="0.35" stroke={m.stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'espresso':
    case 'pourover':
    case 'matcha':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <path d="M36 32H78L72 64C71 67 68 69 65 69H49C46 69 43 67 42 64L36 32Z" fill="#FAFAFA" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M77 38H84C88 38 90 41 90 45C90 49 87 52 83 52H75" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M47 20C47 16 50 15 50 12" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M57 22C57 17 60 16 60 12" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M67 20C67 16 70 15 70 12" stroke={m.fill} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'bouquet':
    case 'wreath':
    case 'vase':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <circle cx="60" cy="40" r="22" stroke={m.fill} strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M60 69V34" stroke={m.stroke} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M60 54C50 51 45 43 44 36C52 37 58 43 60 54Z" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.5" />
          <path d="M60 48C70 45 75 38 77 31C69 32 63 38 60 48Z" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.5" />
          <circle cx="60" cy="28" r="6" fill="#FAFAFA" stroke={m.stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'cosmetics':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <rect x="34" y="34" width="22" height="36" rx="4" fill="#FFFDFC" stroke={m.stroke} strokeWidth="1.75" />
          <rect x="40" y="24" width="10" height="10" rx="1.5" fill={m.fill} fillOpacity="0.25" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M72 42C72 35 77 24 83 27C85 28 85 38 84 48H72V42Z" fill={m.fill} fillOpacity="0.7" stroke={m.stroke} strokeWidth="1.75" />
          <rect x="70" y="48" width="16" height="22" rx="2" fill="#FFFDFC" stroke={m.stroke} strokeWidth="1.75" />
        </svg>
      );
    case 'jewelry':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <circle cx="60" cy="50" r="18" stroke={m.fill} strokeWidth="2.5" />
          <circle cx="60" cy="50" r="13" stroke={m.stroke} strokeWidth="1.2" strokeDasharray="2 3" />
          <path d="M54 27L60 20L66 27L60 34L54 27Z" fill={m.fill} fillOpacity="0.35" stroke={m.stroke} strokeWidth="1.75" />
        </svg>
      );
    case 'clothing':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <path d="M60 20C60 16 63 14 65 15C67 17 65 21 60 23" stroke={m.stroke} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M60 24L38 38L44 45L48 41V68H72V41L76 45L82 38L60 24Z" fill="#FFFDF9" stroke={m.stroke} strokeWidth="1.75" strokeLinejoin="round" />
          <line x1="60" y1="30" x2="60" y2="68" stroke={m.fill} strokeWidth="1.4" strokeDasharray="3 3" />
        </svg>
      );
    case 'pets':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <ellipse cx="60" cy="54" rx="14" ry="12" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.75" />
          <circle cx="42" cy="39" r="5.5" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.75" />
          <circle cx="53" cy="30" r="5.5" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.75" />
          <circle cx="67" cy="30" r="5.5" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.75" />
          <circle cx="78" cy="39" r="5.5" fill={m.fill} fillOpacity="0.22" stroke={m.stroke} strokeWidth="1.75" />
        </svg>
      );
    case 'metalart':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <rect x="34" y="24" width="52" height="42" rx="4" fill="#FFFFFF" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M44 58V34L60 48L76 34V58" stroke={m.fill} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="34" y1="68" x2="86" y2="68" stroke={m.stroke} strokeWidth="1.75" />
        </svg>
      );
    case 'baby':
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <path d="M46 26H74L84 37L77 45L72 41V66C72 69 68 71 60 71C52 71 48 69 48 66V41L43 45L36 37L46 26Z" fill="#FFFFFF" stroke={m.stroke} strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="60" cy="46" r="5" fill={m.fill} fillOpacity="0.3" stroke={m.stroke} strokeWidth="1.4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-22" fill="none">
          <rect x="38" y="34" width="44" height="34" rx="2" fill="#FAFAFA" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M35 34H85V42H35V34Z" fill={m.fill} fillOpacity="0.2" stroke={m.stroke} strokeWidth="1.75" />
          <path d="M60 34V68" stroke={m.fill} strokeWidth="1.75" />
          <path d="M60 34C54 24 46 25 48 31C50 34 56 34 60 34Z" stroke={m.stroke} strokeWidth="1.5" />
          <path d="M60 34C66 24 74 25 72 31C70 34 64 34 60 34Z" stroke={m.stroke} strokeWidth="1.5" />
        </svg>
      );
  }
}

export function ProductVisual({
  imageUrl,
  motif,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
  compact = false,
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = MOTIF_META[motif];

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#F1F2EF] ${aspectClass} ${className}`}
      >
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${meta.bg} ${aspectClass} ${className}`}
      aria-label={alt}
    >
      {!compact && (
        <div className="absolute inset-3 border border-black/[0.06] pointer-events-none" />
      )}
      <div className={compact ? 'scale-[0.55] flex items-center justify-center' : ''}>
        <MotifIllustration motif={motif} />
      </div>
      {!compact && (
        <span className="mt-2 text-[11px] font-medium tracking-wider uppercase text-[#5A5E5A]">
          {meta.label}
        </span>
      )}
    </div>
  );
}
