import { ArrowLeft, Heart, Magnet, Play, Shield, Sparkles, Zap } from 'lucide-react';
import { canBuyShopItem, SHOP_ITEMS } from '../game/shop';
import { MAX_LIVES, PowerUpId, PowerUpState, WORLD_LEVELS } from '../game/types';

interface KioscoShopProps {
  stars: number;
  lives: number;
  powerUps: PowerUpState;
  currentLevelId: number;
  returnPhase: 'worldmap' | 'victory';
  onBuy: (itemId: PowerUpId) => void;
  onContinue: () => void;
  onBack: () => void;
}

function ShopItemIcon({ id }: { id: PowerUpId }) {
  switch (id) {
    case 'extraLife':
      return <Heart className="w-5 h-5 fill-[#ff649b] text-[#fff8ee]" />;
    case 'shield':
      return <Shield className="w-5 h-5 text-[#fff8ee]" />;
    case 'speed':
      return <Zap className="w-5 h-5 fill-[#ffd54a] text-[#fff8ee]" />;
    case 'magnet':
      return <Magnet className="w-5 h-5 text-[#2b2130]" />;
    case 'doubleJump':
      return <Sparkles className="w-5 h-5 text-[#fff8ee]" />;
  }
}

export function KioscoShop({
  stars,
  lives,
  powerUps,
  currentLevelId,
  returnPhase,
  onBuy,
  onContinue,
  onBack,
}: KioscoShopProps) {
  const nextLevel =
    returnPhase === 'victory'
      ? WORLD_LEVELS.find((l) => l.id === currentLevelId + 1)
      : WORLD_LEVELS.find((l) => l.id === currentLevelId);

  const ctaLabel =
    returnPhase === 'victory'
      ? nextLevel
        ? `IR A ${nextLevel.code}`
        : 'VOLVER AL MAPA'
      : 'VOLVER AL MAPA';

  return (
    <div
      data-testid="kiosco-shop"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-[radial-gradient(circle_at_50%_30%,#523963_0%,#2b1f3b_60%,#1a1326_100%)] pointer-events-auto overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#342742] border-4 border-[#2b2130] shadow-[0_8px_0_rgba(20,12,28,0.85)] overflow-hidden my-auto">
        {/* Classic Buenos Aires Kiosco Green & Cream Striped Awning */}
        <div
          className="h-6 border-b-4 border-[#2b2130]"
          style={{
            background:
              'repeating-linear-gradient(90deg, #4b8f62 0 28px, #f7ead1 28px 56px)',
          }}
        />

        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#fff3d6]/20">
          <div>
            <h2 className="text-sm sm:text-lg text-[#ffd54a] pixel-text-shadow-sm tracking-wide">
              KIOSCO PORTEÑO
            </h2>
            <p className="text-[8px] sm:text-[10px] text-[#e6d6f5] mt-1">
              Canjeá tus estrellas antes del próximo tramo
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              data-testid="shop-stars"
              className="flex items-center gap-1.5 bg-[#23192d] border-2 border-[#ffd54a]/80 px-2.5 py-1.5 text-xs text-[#ffd54a] tabular-nums"
            >
              <span>★</span>
              <span>{stars}</span>
            </div>
            <div
              data-testid="shop-lives"
              className="flex items-center gap-1.5 bg-[#23192d] border-2 border-[#ff649b]/80 px-2.5 py-1.5 text-xs text-[#ff91b8] tabular-nums"
            >
              <span>♥</span>
              <span>
                {lives}/{MAX_LIVES}
              </span>
            </div>
          </div>
        </div>

        {/* Power-Up Cards Grid */}
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {SHOP_ITEMS.map((item, idx) => {
            const check = canBuyShopItem(item.id, stars, lives, powerUps);
            const isOwned = item.id !== 'extraLife' && powerUps[item.id];
            const isMaxLives = item.id === 'extraLife' && lives >= MAX_LIVES;
            const spanLast = SHOP_ITEMS.length % 2 === 1 && idx === SHOP_ITEMS.length - 1;

            return (
              <div
                key={item.id}
                className={`flex items-center gap-3 p-3 border-2 ${spanLast ? 'sm:col-span-2' : ''} ${
                  isOwned
                    ? 'bg-[#2a3b34] border-[#79d18c]'
                    : 'bg-[#261c33] border-[#fff3d6]/30'
                }`}
              >
                <div
                  className="w-11 h-11 shrink-0 border-2 border-[#2b2130] flex items-center justify-center shadow-[0_3px_0_rgba(0,0,0,0.45)]"
                  style={{ backgroundColor: item.badgeColor }}
                >
                  <ShopItemIcon id={item.id} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-[10px] sm:text-[11px] text-[#fff8ee] leading-tight">
                    {item.name}
                  </div>
                  <div className="text-[8px] text-[#ccbde0] leading-snug mt-1">
                    {item.desc}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!check.ok}
                  data-buy-item={item.id}
                  onClick={() => onBuy(item.id)}
                  className={`pixel-btn shrink-0 px-2.5 py-2 text-[9px] leading-none tabular-nums flex flex-col items-center gap-1 ${
                    isOwned
                      ? 'bg-[#4b8f62] text-[#fff8ee] cursor-default'
                      : isMaxLives
                        ? 'bg-[#4c4259] text-[#bdb1cc] cursor-not-allowed'
                        : check.ok
                          ? 'bg-[#ff649b] hover:bg-[#ff79aa] text-[#fff8ee] cursor-pointer'
                          : 'bg-[#4c4259] text-[#bdb1cc] cursor-not-allowed'
                  }`}
                >
                  {isOwned ? (
                    <span>ACTIVO</span>
                  ) : isMaxLives ? (
                    <span>MÁXIMO</span>
                  ) : (
                    <>
                      <span>COMPRAR</span>
                      <span className="text-[#ffe27a]">★ {item.cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#261c33]/80 border-t-2 border-[#fff3d6]/20 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pixel-btn bg-[#43334c] hover:bg-[#574363] text-[#fff6e6] px-3.5 py-2.5 text-[10px] sm:text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ATRÁS</span>
          </button>

          <button
            type="button"
            data-shop-continue="true"
            onClick={onContinue}
            className="pixel-btn bg-[#529468] hover:bg-[#64ab7b] text-[#fff8ee] px-5 sm:px-6 py-2.5 text-[10px] sm:text-xs flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{ctaLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
