import React, { useEffect, useState } from 'react';
import { Shop } from '../../types/marketplace';

interface ShopVisualProps {
  shop: Pick<Shop, 'id' | 'name' | 'category' | 'cardImageUrl' | 'heroImageUrl'>;
  variant?: 'card' | 'hero' | 'square';
  className?: string;
}

function ShopEmblemArtwork({ shopId }: { shopId: string }) {
  switch (shopId) {
    case 'daily-crumb':
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#FDF6EA] p-3">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[164px]" fill="none">
            {/* Outer warm bakery crest */}
            <circle cx="90" cy="90" r="78" fill="#FFFBF4" stroke="#3B2112" strokeWidth="2.4" />
            <circle cx="90" cy="90" r="71" stroke="#C87A2B" strokeWidth="1.2" strokeDasharray="3 3" />

            {/* Subtle hearth steam wisps */}
            <path d="M76 34C74 28 79 24 77 18" stroke="#D18A3B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M90 31C88 24 93 20 91 14" stroke="#D18A3B" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M104 34C102 28 107 24 105 18" stroke="#D18A3B" strokeWidth="1.8" strokeLinecap="round" />

            {/* Golden wheat stalks flanking the loaf */}
            <path d="M40 88C46 72 56 60 68 53" stroke="#B66B20" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="47" cy="72" rx="4" ry="2.4" transform="rotate(-35 47 72)" fill="#E3A548" stroke="#3B2112" strokeWidth="1.2" />
            <ellipse cx="55" cy="63" rx="4" ry="2.4" transform="rotate(-35 55 63)" fill="#E3A548" stroke="#3B2112" strokeWidth="1.2" />
            <path d="M140 88C134 72 124 60 112 53" stroke="#B66B20" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="133" cy="72" rx="4" ry="2.4" transform="rotate(35 133 72)" fill="#E3A548" stroke="#3B2112" strokeWidth="1.2" />
            <ellipse cx="125" cy="63" rx="4" ry="2.4" transform="rotate(35 125 63)" fill="#E3A548" stroke="#3B2112" strokeWidth="1.2" />

            {/* Scored artisan sourdough boule */}
            <path
              d="M52 84C52 60 69 46 90 46C111 46 128 60 128 84C128 90 122 93 114 93H66C58 93 52 90 52 84Z"
              fill="#E7A95B"
              stroke="#3B2112"
              strokeWidth="2.3"
            />
            {/* Bread crust highlights & scoring slashes */}
            <path d="M70 57C76 62 81 69 84 78" stroke="#FFF6E8" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M88 53C93 59 97 67 99 77" stroke="#FFF6E8" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M104 58C108 63 111 69 113 77" stroke="#FFF6E8" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="46" y1="93" x2="134" y2="93" stroke="#3B2112" strokeWidth="2.2" strokeLinecap="round" />

            {/* Brand typography */}
            <text
              x="90"
              y="119"
              textAnchor="middle"
              fill="#2B160B"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="20"
              letterSpacing="-0.3"
            >
              Daily Crumb
            </text>
            <line x1="56" y1="127" x2="124" y2="127" stroke="#C87A2B" strokeWidth="1.4" />
            <text
              x="90"
              y="141"
              textAnchor="middle"
              fill="#8C4E14"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              letterSpacing="2.2"
              fontSize="8"
            >
              ARTISAN BAKERY
            </text>
          </svg>
        </div>
      );

    case 'khurana-cosmetics':
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#FFF8F3] p-4">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[160px]" fill="none">
            <g stroke="#C65D6B" strokeWidth="3.5" strokeLinecap="round">
              <line x1="42" y1="42" x2="138" y2="42" />
              <line x1="42" y1="52" x2="138" y2="52" />
              <line x1="42" y1="62" x2="138" y2="62" />
              <line x1="42" y1="72" x2="138" y2="72" />
              <line x1="42" y1="82" x2="138" y2="82" />
              <line x1="42" y1="92" x2="138" y2="92" />
              <line x1="42" y1="102" x2="138" y2="102" />
              <line x1="42" y1="112" x2="138" y2="112" />
              <line x1="42" y1="122" x2="138" y2="122" />
            </g>
            {/* Lipstick bullet & casing */}
            <path d="M81 55C81 44 90 30 98 33C102 35 101 50 99 66H81V55Z" fill="#E3979E" stroke="#361E24" strokeWidth="2.5" />
            <rect x="78" y="66" width="24" height="18" rx="2" fill="#F9E5DE" stroke="#361E24" strokeWidth="2.5" />
            <rect x="75" y="84" width="30" height="36" rx="3" fill="#B84B59" stroke="#361E24" strokeWidth="2.5" />
            {/* Cap resting beside */}
            <rect x="103" y="102" width="24" height="18" rx="3" transform="rotate(-12 103 102)" fill="#9E3B49" stroke="#361E24" strokeWidth="2.5" />
            <text
              x="90"
              y="148"
              textAnchor="middle"
              fill="#1E191B"
              fontFamily="Fraunces, Georgia, serif"
              fontStyle="italic"
              fontWeight="600"
              fontSize="22"
            >
              Khurana
            </text>
            <text
              x="90"
              y="161"
              textAnchor="middle"
              fill="#6E5A5E"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              letterSpacing="2.5"
              fontSize="7"
            >
              COSMETICS
            </text>
          </svg>
        </div>
      );

    case 'eva-18':
      return (
        <div className="flex h-full w-full items-center justify-center bg-white p-4">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[164px]" fill="none">
            {/* Botanical flourish + Eva 18 crest */}
            <path
              d="M28 84C36 74 50 76 58 84C48 92 36 92 28 84Z"
              fill="#A88E46"
              fillOpacity="0.22"
              stroke="#A88E46"
              strokeWidth="2"
            />
            <path d="M22 98C44 106 86 106 146 98" stroke="#A88E46" strokeWidth="2" strokeLinecap="round" />
            <text
              x="92"
              y="88"
              textAnchor="middle"
              fill="#9F853B"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="600"
              fontSize="36"
              letterSpacing="-1"
            >
              eva18
            </text>
            <text x="150" y="54" fill="#9F853B" fontSize="9" fontWeight="700">
              TM
            </text>
            <line x1="68" y1="114" x2="152" y2="114" stroke="#A88E46" strokeWidth="1.5" />
            <text
              x="112"
              y="128"
              textAnchor="middle"
              fill="#7A652A"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
              letterSpacing="1.6"
              fontSize="10"
            >
              JEWELLERY
            </text>
            <line x1="68" y1="134" x2="152" y2="134" stroke="#A88E46" strokeWidth="1.5" />
            <text
              x="105"
              y="148"
              textAnchor="middle"
              fill="#8D7B4A"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontSize="9"
            >
              varieties unlimited
            </text>
          </svg>
        </div>
      );

    case 'khadi-bhawan':
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#FAF7F5] p-4">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[160px]" fill="none">
            {/* Minimalist garment hanger */}
            <path
              d="M90 54C90 48 94 44 98 46C101 48 100 54 94 58L90 61"
              stroke="#242220"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M90 62L30 98C26 100 28 106 34 106H146C152 106 154 100 150 98L90 62Z"
              fill="#FFFFFF"
              stroke="#242220"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <line x1="48" y1="99" x2="132" y2="99" stroke="#7A736D" strokeWidth="1.2" />
            <text
              x="90"
              y="128"
              textAnchor="middle"
              fill="#242220"
              fontFamily="Fraunces, Georgia, serif"
              fontSize="16"
              letterSpacing="1.4"
            >
              KHADI
            </text>
            <text
              x="90"
              y="146"
              textAnchor="middle"
              fill="#242220"
              fontFamily="Fraunces, Georgia, serif"
              fontSize="16"
              letterSpacing="1.4"
            >
              BHAWAN
            </text>
          </svg>
        </div>
      );

    case 'i-love-pets':
      return (
        <div className="flex h-full w-full items-center justify-center bg-white p-3">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[164px]" fill="none">
            <circle cx="90" cy="90" r="78" fill="#FFFDFB" stroke="#222126" strokeWidth="2.5" />
            <circle cx="90" cy="90" r="52" fill="#FFF4EC" stroke="#D94B72" strokeWidth="1.5" strokeDasharray="3 3" />
            {/* Paw prints */}
            <circle cx="30" cy="90" r="5" fill="#222126" />
            <circle cx="24" cy="82" r="2.2" fill="#222126" />
            <circle cx="30" cy="80" r="2.2" fill="#222126" />
            <circle cx="36" cy="82" r="2.2" fill="#222126" />
            <circle cx="150" cy="90" r="5" fill="#222126" />
            <circle cx="144" cy="82" r="2.2" fill="#222126" />
            <circle cx="150" cy="80" r="2.2" fill="#222126" />
            <circle cx="156" cy="82" r="2.2" fill="#222126" />
            {/* Friendly puppy silhouette */}
            <circle cx="74" cy="88" r="20" fill="#A99E9A" stroke="#222126" strokeWidth="2" />
            <ellipse cx="56" cy="88" rx="7" ry="14" fill="#635B59" stroke="#222126" strokeWidth="2" />
            <ellipse cx="91" cy="86" rx="6" ry="12" fill="#635B59" stroke="#222126" strokeWidth="2" />
            <circle cx="69" cy="86" r="2.6" fill="#222126" />
            <circle cx="80" cy="86" r="2.6" fill="#222126" />
            <ellipse cx="75" cy="94" rx="4" ry="3" fill="#222126" />
            {/* Friendly kitten silhouette */}
            <circle cx="110" cy="96" r="16" fill="#F4A55D" stroke="#222126" strokeWidth="2" />
            <path d="M98 84L96 72L106 80" fill="#F4A55D" stroke="#222126" strokeWidth="2" strokeLinejoin="round" />
            <path d="M122 84L124 72L114 80" fill="#F4A55D" stroke="#222126" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="105" cy="95" r="2.2" fill="#222126" />
            <circle cx="115" cy="95" r="2.2" fill="#222126" />
            <path d="M108 101L112 101L110 103Z" fill="#D94B72" />
            <text
              x="90"
              y="32"
              textAnchor="middle"
              fill="#D9386A"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="15"
            >
              I Love Pets
            </text>
            <text
              x="90"
              y="156"
              textAnchor="middle"
              fill="#D9386A"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="14"
            >
              Care &amp; Treats
            </text>
          </svg>
        </div>
      );

    case 'metal-art':
      return (
        <div className="flex h-full w-full items-center justify-center bg-white p-4">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[164px]" fill="none">
            <rect x="24" y="64" width="132" height="52" rx="8" fill="#FCF9F9" stroke="#EFE2E2" strokeWidth="1.5" />
            {/* Stylized angular M + A metal craft mark */}
            <path
              d="M34 102V76L46 89L58 76V102"
              stroke="#6F1519"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="105"
              y="96"
              textAnchor="middle"
              fill="#6F1519"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              letterSpacing="1.2"
              fontSize="18"
            >
              ETAL ART
            </text>
            <line x1="34" y1="108" x2="146" y2="108" stroke="#6F1519" strokeWidth="1.8" />
          </svg>
        </div>
      );

    case 'oyee-baby':
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#009EE0] p-3">
          <svg viewBox="0 0 180 180" className="h-full w-full max-w-[164px]" fill="none">
            {/* Warm friendly baby crest */}
            <circle cx="90" cy="74" r="34" fill="#FBE0C4" stroke="#53321E" strokeWidth="2.5" />
            {/* Hair curl */}
            <path d="M84 42C89 30 98 31 95 42" fill="#D57D2E" stroke="#53321E" strokeWidth="2.2" strokeLinecap="round" />
            {/* Ears */}
            <circle cx="55" cy="76" r="6" fill="#FBE0C4" stroke="#53321E" strokeWidth="2.2" />
            <circle cx="125" cy="76" r="6" fill="#FBE0C4" stroke="#53321E" strokeWidth="2.2" />
            {/* Eyes */}
            <circle cx="77" cy="73" r="6" fill="#3B2314" />
            <circle cx="79" cy="71" r="2" fill="#FFFFFF" />
            <circle cx="103" cy="73" r="6" fill="#3B2314" />
            <circle cx="105" cy="71" r="2" fill="#FFFFFF" />
            {/* Rosy cheeks & smile */}
            <ellipse cx="69" cy="84" rx="5" ry="3" fill="#F59B8C" fillOpacity="0.55" />
            <ellipse cx="111" cy="84" rx="5" ry="3" fill="#F59B8C" fillOpacity="0.55" />
            <path d="M82 88C86 94 94 94 98 88" stroke="#8F2E28" strokeWidth="2.5" strokeLinecap="round" />
            {/* Sunburst yellow badge */}
            <rect x="26" y="114" width="128" height="34" rx="10" fill="#F7C927" stroke="#53321E" strokeWidth="2.2" />
            <text
              x="90"
              y="136"
              textAnchor="middle"
              fill="#D43B1B"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              letterSpacing="0.8"
              fontSize="16"
            >
              OYEE BABY!
            </text>
          </svg>
        </div>
      );

    default:
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#F3F2FC] p-4 text-center">
          <span className="text-lg font-bold text-[#584AB7]">
            {shopId.replace(/-/g, ' ')}
          </span>
        </div>
      );
  }
}

const EMBLEM_SHOP_IDS = new Set([
  'khurana-cosmetics',
  'eva-18',
  'khadi-bhawan',
  'i-love-pets',
  'metal-art',
  'oyee-baby',
]);

export function ShopVisual({
  shop,
  variant = 'card',
  className = '',
}: ShopVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const rawUrl = variant === 'hero' ? shop.heroImageUrl : shop.cardImageUrl;
  const forceSquareEmblem =
    variant === 'square' &&
    (EMBLEM_SHOP_IDS.has(shop.id) ||
      (shop.id === 'daily-crumb' &&
        (!rawUrl ||
          rawUrl ===
            '/src/assets/images/product_sourdough_loaf_1796881387097.jpg')));
  const isEmblem = !rawUrl || rawUrl.startsWith('emblem:') || forceSquareEmblem;

  useEffect(() => {
    setImgFailed(false);
  }, [rawUrl]);

  if (isEmblem || imgFailed) {
    return (
      <div className={`relative h-full w-full overflow-hidden ${className}`}>
        <ShopEmblemArtwork shopId={shop.id} />
      </div>
    );
  }

  return (
    <img
      src={rawUrl}
      alt={shop.name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
