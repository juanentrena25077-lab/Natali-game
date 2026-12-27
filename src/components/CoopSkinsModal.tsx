import { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import {
  COOP_SKINS,
  CoopCharacterKey,
  CoopSkinDef,
  CoopSkinSelection,
  loadCoopSkins,
  saveCoopSkins,
} from '../game/coopCore';

interface CoopSkinsModalProps {
  initialCharacter?: CoopCharacterKey;
  onClose: () => void;
}

function SkinAvatarPreview({ skin }: { skin: CoopSkinDef }) {
  return (
    <div className="relative w-14 h-16 flex items-end justify-center shrink-0">
      <svg
        viewBox="0 0 28 32"
        className={`w-12 h-14 ${skin.unlocked ? '' : 'opacity-65'}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Ground shadow */}
        <rect x="6" y="29" width="16" height="2" fill="rgba(20,14,28,0.45)" />
        {/* Hair */}
        <rect x="8" y="3" width="12" height="5" fill={skin.character === 'juan' ? '#3a2520' : '#4a2623'} />
        {skin.character === 'natalia' && (
          <>
            <rect x="6" y="5" width="3" height="10" fill="#4a2623" />
            <rect x="19" y="5" width="3" height="10" fill="#4a2623" />
          </>
        )}
        {/* Face */}
        <rect x="8" y="7" width="12" height="8" fill="#f3c6a5" />
        {/* Glasses for Juan / Accent clip for Natalia */}
        {skin.character === 'juan' ? (
          <>
            <rect x="9" y="10" width="4" height="3" fill="#2b2130" />
            <rect x="15" y="10" width="4" height="3" fill="#2b2130" />
            <rect x="13" y="11" width="2" height="1" fill="#2b2130" />
            <rect x="10" y="11" width="2" height="1" fill="#d9eefc" />
            <rect x="16" y="11" width="2" height="1" fill="#d9eefc" />
          </>
        ) : (
          <>
            <rect x="10" y="10" width="2" height="2" fill="#2b2130" />
            <rect x="16" y="10" width="2" height="2" fill="#2b2130" />
            <rect x="17" y="4" width="3" height="2" fill={skin.accentColor} />
          </>
        )}
        {/* Torso / shirt */}
        <rect x="7" y="15" width="14" height="9" fill={skin.swatchTop} />
        <rect x="9" y="17" width="10" height="2" fill={skin.accentColor} />
        {/* Arms */}
        <rect x="5" y="16" width="2" height="6" fill="#f3c6a5" />
        <rect x="21" y="16" width="2" height="6" fill="#f3c6a5" />
        {/* Pants / skirt */}
        <rect x="8" y="24" width="5" height="4" fill={skin.swatchBottom} />
        <rect x="15" y="24" width="5" height="4" fill={skin.swatchBottom} />
        {/* Shoes */}
        <rect x="7" y="28" width="6" height="2" fill="#2b2130" />
        <rect x="15" y="28" width="6" height="2" fill="#2b2130" />
      </svg>
    </div>
  );
}

export function CoopSkinsModal({ initialCharacter = 'juan', onClose }: CoopSkinsModalProps) {
  const [tab, setTab] = useState<CoopCharacterKey>(initialCharacter);
  const [selected, setSelected] = useState<CoopSkinSelection>(() => loadCoopSkins());

  const skins = COOP_SKINS.filter((s) => s.character === tab);
  const activeId = selected[tab];

  const handleEquip = (skin: CoopSkinDef) => {
    if (!skin.unlocked) return;
    const next: CoopSkinSelection = { ...selected, [skin.character]: skin.id };
    setSelected(next);
    saveCoopSkins(next);
  };

  return (
    <div
      data-testid="coop-skins-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140e1d]/86 pointer-events-auto"
    >
      <div className="pixel-panel w-full max-w-2xl p-5 sm:p-6 flex flex-col gap-5 text-[#fff8ee]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base text-[#ffd54a] pixel-text-shadow-sm">
              SKINS ONLINE
            </h2>
            <p className="text-[8px] sm:text-[9px] text-[#cbbad6] mt-1.5 leading-relaxed">
              Catálogo preparado para futuros trajes de Juan y Natalia.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú de skins"
            className="pixel-btn w-10 h-10 bg-[#43334c] hover:bg-[#574363] text-[#fff8ee] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Character Tabs */}
        <div className="grid grid-cols-2 gap-2.5 bg-[#1b1224] p-1.5 border-2 border-[#fff3d6]/30">
          <button
            type="button"
            data-testid="skins-tab-juan"
            onClick={() => setTab('juan')}
            className={`min-h-[42px] px-3 py-2 text-[9px] sm:text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'juan'
                ? 'bg-[#ffd54a] text-[#2b2130] border-2 border-[#2b2130]'
                : 'text-[#e3d6ec] hover:bg-[#2c1f3a]'
            }`}
          >
            JUAN (J1)
          </button>
          <button
            type="button"
            data-testid="skins-tab-natalia"
            onClick={() => setTab('natalia')}
            className={`min-h-[42px] px-3 py-2 text-[9px] sm:text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'natalia'
                ? 'bg-[#ff649b] text-[#2b2130] border-2 border-[#2b2130]'
                : 'text-[#e3d6ec] hover:bg-[#2c1f3a]'
            }`}
          >
            NATALIA (J2)
          </button>
        </div>

        {/* Skin Slots Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[52vh] overflow-y-auto pr-0.5">
          {skins.map((skin) => {
            const isEquipped = activeId === skin.id;
            return (
              <div
                key={skin.id}
                className={`flex items-center gap-3 p-3.5 border-2 transition-colors ${
                  isEquipped
                    ? 'bg-[#362845] border-[#ffd54a]'
                    : skin.unlocked
                      ? 'bg-[#251a31] border-[#fff3d6]/45'
                      : 'bg-[#1f1629]/85 border-[#fff3d6]/20'
                }`}
              >
                <SkinAvatarPreview skin={skin} />
                <div className="flex-1 min-w-0 flex flex-col gap-1.5 text-left">
                  <div className="text-[9px] sm:text-[10px] text-[#fff8ee] truncate">
                    {skin.name}
                  </div>
                  <div className="text-[8px] text-[#cbbad6] leading-snug">
                    {skin.tagline}
                  </div>
                  <div className="pt-1">
                    {isEquipped ? (
                      <span className="inline-flex items-center gap-1 text-[8px] text-[#ffd54a]">
                        <Check className="w-3 h-3" />
                        <span>EQUIPADA</span>
                      </span>
                    ) : skin.unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleEquip(skin)}
                        className="pixel-btn bg-[#4298c9] hover:bg-[#55addd] text-[#fff8ee] px-3 py-1.5 text-[8px] cursor-pointer whitespace-nowrap"
                      >
                        EQUIPAR
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[8px] text-[#9b88ad]">
                        <Lock className="w-3 h-3" />
                        <span>PRÓXIMAMENTE</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end pt-1">
          <button
            type="button"
            data-testid="skins-close-btn"
            onClick={onClose}
            className="pixel-btn min-h-[46px] bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] px-6 py-2.5 text-[10px] cursor-pointer whitespace-nowrap"
          >
            LISTO
          </button>
        </div>
      </div>
    </div>
  );
}
