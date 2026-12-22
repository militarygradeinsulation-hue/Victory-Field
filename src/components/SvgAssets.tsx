import type { ConcessionItem, MerchItem } from '../types/stadium';

export function IndyOriginalCrest({ className = 'w-8 h-8 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-label="Indy's Original Home Team 1902 Crest">
      <circle cx="32" cy="32" r="30" fill="#14284b" stroke="#d4a34b" strokeWidth="2.5" />
      {/* Subtle geometric Eastern Woodlands ribbon-work diamond ring */}
      <circle cx="32" cy="32" r="24" fill="none" stroke="#6ba4d9" strokeWidth="1.5" strokeDasharray="4 3" />
      <polygon points="32,4 35,8 32,12 29,8" fill="#d4a34b" />
      <polygon points="32,52 35,56 32,60 29,56" fill="#d4a34b" />
      <polygon points="4,32 8,29 12,32 8,35" fill="#6ba4d9" />
      <polygon points="52,32 56,29 60,32 56,35" fill="#6ba4d9" />
      {/* Classic serif / blackletter-inspired "I" */}
      <path
        d="M23 19 H41 L38 23 H35 V40 H38 L41 44 H23 L26 40 H29 V23 H26 Z"
        fill="#f3efe6"
        stroke="#b51e2e"
        strokeWidth="1.2"
      />
      <text
        x="32"
        y="51"
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="700"
        fill="#d4a34b"
        fontFamily="monospace"
        letterSpacing="1"
      >
        1902
      </text>
    </svg>
  );
}

export function FoodIllustration({ kind }: { kind: ConcessionItem['iconKey'] }) {
  switch (kind) {
    case 'hotdog':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <ellipse cx="40" cy="44" rx="30" ry="7" fill="rgba(0,0,0,0.35)" />
          <path d="M12 28 C12 18, 68 18, 68 28 C68 38, 12 38, 12 28Z" fill="#d99a52" />
          <path d="M8 25 C8 20, 72 20, 72 25 C72 30, 8 30, 8 25Z" fill="#b8422b" />
          <path d="M14 24 Q20 20 26 24 T38 24 T50 24 T62 24" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M12 31 C12 27, 68 27, 68 31 C68 39, 12 39, 12 31Z" fill="#e5b06d" />
        </svg>
      );
    case 'burger':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <ellipse cx="40" cy="46" rx="26" ry="6" fill="rgba(0,0,0,0.35)" />
          <rect x="18" y="34" width="44" height="8" rx="4" fill="#d99a52" />
          <rect x="16" y="28" width="48" height="7" rx="3" fill="#5c2f1a" />
          <path d="M17 28 L63 28 L59 33 L46 28 L33 34 L21 28Z" fill="#facc15" />
          <path d="M18 24 Q24 21 30 24 T42 24 T54 24 T62 24 L62 27 L18 27Z" fill="#4ade80" />
          <path d="M17 23 C17 10, 63 10, 63 23Z" fill="#e2a65f" />
          <circle cx="30" cy="17" r="1.4" fill="#fef3c7" />
          <circle cx="40" cy="15" r="1.4" fill="#fef3c7" />
          <circle cx="50" cy="17" r="1.4" fill="#fef3c7" />
        </svg>
      );
    case 'nachos':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <polygon points="22,30 34,12 44,30" fill="#eab308" />
          <polygon points="36,30 48,14 58,30" fill="#facc15" />
          <polygon points="16,32 28,17 38,32" fill="#ca8a04" />
          <circle cx="38" cy="21" r="2.5" fill="#dc2626" />
          <circle cx="46" cy="24" r="2.2" fill="#16a34a" />
          <path d="M16 30 L64 30 L57 46 L23 46Z" fill="#b51e2e" />
          <rect x="14" y="28" width="52" height="5" rx="2" fill="#142238" />
        </svg>
      );
    case 'pretzel':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path
            d="M24 38 C12 34, 14 14, 30 16 C38 17, 42 26, 40 34 M56 38 C68 34, 66 14, 50 16 C42 17, 38 26, 40 34 M22 36 Q40 48 58 36"
            fill="none"
            stroke="#9c5a2a"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <circle cx="24" cy="22" r="1.4" fill="#fef3c7" />
          <circle cx="52" cy="20" r="1.4" fill="#fef3c7" />
          <circle cx="40" cy="39" r="1.4" fill="#fef3c7" />
        </svg>
      );
    case 'tots':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M16 30 L64 30 L58 46 L22 46Z" fill="#e2e8f0" />
          <rect x="20" y="20" width="14" height="10" rx="4" fill="#d9912b" />
          <rect x="34" y="16" width="14" height="11" rx="4" fill="#e8a93f" />
          <rect x="46" y="21" width="14" height="10" rx="4" fill="#cf8622" />
          <path d="M24 26 Q38 18 54 27" fill="none" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'beer':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M28 16 L52 16 L49 48 L31 48Z" fill="#eab308" />
          <path d="M28 16 Q32 8 40 12 Q48 7 52 16Z" fill="#f8fafc" />
          <circle cx="36" cy="32" r="1.5" fill="#fef08a" />
          <circle cx="43" cy="26" r="1.2" fill="#fef08a" />
          <circle cx="40" cy="40" r="1.4" fill="#fef08a" />
          <rect x="26" y="15" width="28" height="3" rx="1.5" fill="#e2e8f0" opacity="0.5" />
        </svg>
      );
    case 'lemonade':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <line x1="45" y1="8" x2="40" y2="28" stroke="#b51e2e" strokeWidth="3" strokeLinecap="round" />
          <path d="M27 18 L53 18 L48 48 L32 48Z" fill="#fde047" />
          <rect x="24" y="16" width="32" height="5" rx="2" fill="#f8fafc" opacity="0.8" />
          <circle cx="40" cy="33" r="6" fill="#facc15" stroke="#ffffff" strokeWidth="1.5" />
        </svg>
      );
    case 'icecream':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <circle cx="34" cy="25" r="10" fill="#fef3c7" />
          <circle cx="46" cy="24" r="10" fill="#78350f" />
          <circle cx="40" cy="18" r="3" fill="#dc2626" />
          <path d="M20 30 L60 30 L56 44 L24 44Z" fill="#b51e2e" />
          <rect x="52" y="34" width="14" height="5" rx="2" fill="#b51e2e" />
        </svg>
      );
    case 'popcorn':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <circle cx="30" cy="20" r="6" fill="#fef08a" />
          <circle cx="40" cy="16" r="7" fill="#fde047" />
          <circle cx="50" cy="20" r="6" fill="#fef08a" />
          <circle cx="36" cy="23" r="5" fill="#fef9c3" />
          <circle cx="46" cy="23" r="5" fill="#fef9c3" />
          <path d="M23 24 L57 24 L51 48 L29 48Z" fill="#f8fafc" />
          <path d="M29 24 L35 24 L34 48 L31 48Z" fill="#b51e2e" />
          <path d="M41 24 L47 24 L45 48 L41 48Z" fill="#b51e2e" />
        </svg>
      );
    case 'drink':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <line x1="44" y1="8" x2="40" y2="20" stroke="#b51e2e" strokeWidth="3" strokeLinecap="round" />
          <path d="M28 19 L52 19 L48 48 L32 48Z" fill="#38bdf8" />
          <rect x="25" y="16" width="30" height="4.5" rx="2" fill="#e2e8f0" />
          <path d="M31 28 L49 28 L48 36 L32 36Z" fill="#ffffff" opacity="0.35" />
        </svg>
      );
  }
}

export function MerchIllustration({ kind }: { kind: MerchItem['iconKey'] }) {
  switch (kind) {
    case 'jersey':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M24 10 L32 8 Q40 16 48 8 L56 10 L68 22 L59 29 L53 23 L53 48 L27 48 L27 23 L21 29 L12 22Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <line x1="40" y1="13" x2="40" y2="48" stroke="#b51e2e" strokeWidth="2.2" />
          <text x="40" y="31" textAnchor="middle" fill="#b51e2e" fontSize="10" fontWeight="700" fontFamily="Barlow Condensed">INDY</text>
        </svg>
      );
    case 'cap':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M18 36 C18 16, 56 14, 58 34 L70 38 C56 42, 32 42, 18 38Z" fill="#b51e2e" />
          <path d="M38 16 L38 35" stroke="#142238" strokeWidth="1.6" opacity="0.4" />
          <circle cx="38" cy="14" r="2.2" fill="#142238" />
          <text x="36" y="31" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700" fontFamily="Barlow Condensed">I</text>
        </svg>
      );
    case 'rowdie':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <circle cx="29" cy="15" r="6" fill="#7a4826" />
          <circle cx="51" cy="15" r="6" fill="#7a4826" />
          <circle cx="40" cy="24" r="13" fill="#7a4826" />
          <path d="M29 18 C29 10, 51 10, 51 18Z" fill="#142238" />
          <ellipse cx="40" cy="29" rx="6.5" ry="4.5" fill="#d9b086" />
          <circle cx="40" cy="27.5" r="2" fill="#111827" />
          <circle cx="35" cy="22" r="1.8" fill="#111827" />
          <circle cx="45" cy="22" r="1.8" fill="#111827" />
          <rect x="27" y="35" width="26" height="16" rx="6" fill="#b51e2e" />
          <text x="40" y="46" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700">00</text>
        </svg>
      );
    case 'hoodie':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M24 14 Q40 6 56 14 L67 28 L58 33 L54 26 L54 49 L26 49 L26 26 L22 33 L13 28Z" fill="#164030" stroke="#2f6c54" strokeWidth="1.2" />
          <text x="40" y="32" textAnchor="middle" fill="#d4a34b" fontSize="8" fontWeight="700">VICTORY</text>
        </svg>
      );
    case 'bat':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <g transform="rotate(-32 40 28)">
            <rect x="10" y="25" width="60" height="6.5" rx="3" fill="#c99c62" />
            <rect x="8" y="24" width="6" height="8.5" rx="2" fill="#8b5a2b" />
            <rect x="34" y="25" width="12" height="6.5" fill="#7c4d28" opacity="0.55" />
          </g>
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M24 10 L56 10 L68 24 L59 30 L54 24 L54 49 L26 49 L26 24 L21 30 L12 24Z" fill="#164030" />
          <line x1="40" y1="10" x2="40" y2="49" stroke="#d4a34b" strokeWidth="2" />
          <path d="M24 10 L12 24 L17 27 L27 15Z" fill="#b51e2e" />
          <path d="M56 10 L68 24 L63 27 L53 15Z" fill="#b51e2e" />
        </svg>
      );
    case 'pennant':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <line x1="16" y1="8" x2="16" y2="48" stroke="#cbd5e1" strokeWidth="3" />
          <polygon points="18,12 68,25 18,38" fill="#b51e2e" />
          <polygon points="18,15 58,25 18,35" fill="none" stroke="#d4a34b" strokeWidth="1.5" />
          <text x="34" y="28" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="700">INDY</text>
        </svg>
      );
    case 'ball':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <circle cx="40" cy="28" r="18" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <path d="M29 14 Q36 28 29 42" fill="none" stroke="#b51e2e" strokeWidth="2" strokeDasharray="3 2" />
          <path d="M51 14 Q44 28 51 42" fill="none" stroke="#b51e2e" strokeWidth="2" strokeDasharray="3 2" />
        </svg>
      );
    case 'tshirt':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M25 11 Q40 17 55 11 L68 22 L59 30 L54 24 L54 48 L26 48 L26 24 L21 30 L12 22Z" fill="#142238" stroke="#334155" strokeWidth="1.2" />
          <text x="40" y="31" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="700">INDY</text>
        </svg>
      );
    case 'foamfinger':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <path d="M35 8 C35 5, 42 5, 42 8 L42 24 L52 24 C56 24, 57 30, 54 34 L50 48 L30 48 L27 32 C26 27, 30 24, 35 24Z" fill="#b51e2e" stroke="#f8fafc" strokeWidth="1.5" />
          <text x="41" y="40" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">#1</text>
        </svg>
      );
    case 'bobblehead':
      return (
        <svg viewBox="0 0 80 56" className="w-16 h-12 shrink-0" aria-hidden="true">
          <ellipse cx="40" cy="48" rx="16" ry="4" fill="#166534" />
          <rect x="33" y="33" width="14" height="14" rx="4" fill="#b51e2e" />
          <circle cx="30" cy="14" r="5" fill="#7a4826" />
          <circle cx="50" cy="14" r="5" fill="#7a4826" />
          <circle cx="40" cy="22" r="12.5" fill="#7a4826" />
          <ellipse cx="40" cy="26" rx="5.5" ry="4" fill="#d9b086" />
          <circle cx="40" cy="24.5" r="1.8" fill="#111827" />
          <circle cx="35" cy="20" r="1.6" fill="#111827" />
          <circle cx="45" cy="20" r="1.6" fill="#111827" />
        </svg>
      );
  }
}
