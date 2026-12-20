import { useEffect } from 'react';
import { Home, ShoppingBag, X } from 'lucide-react';
import type { ActiveShopOrPropertyModal } from '../core/types';

interface ShopPropertyModalProps {
  modal: ActiveShopOrPropertyModal;
  cash: number;
  onBuyShopItem: (shopId: string, itemId: string) => void;
  onBuyProperty: (propertyId: string) => void;
  onEnterProperty: (propertyId: string) => void;
  onClose: () => void;
}

export function ShopPropertyModal({
  modal,
  cash,
  onBuyShopItem,
  onBuyProperty,
  onEnterProperty,
  onClose,
}: ShopPropertyModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isShop = modal.kind === 'shop';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#120f0d]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={modal.title}
    >
      <div className="w-full max-w-md rounded-[3px] border-2 border-[#f5e7cf]/35 bg-[#1b1714] p-5 text-[#fff7ea] shadow-[0_14px_40px_rgba(0,0,0,0.68)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#f5e7cf]/15 pb-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#f5b841] text-[#171310]">
              {isShop ? <ShoppingBag className="h-4 w-4" /> : <Home className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#f5b841] leading-none truncate">
                {modal.title}
              </h2>
              <p className="mt-1 text-xs text-[#d6cbb8]">{modal.subtitle}</p>
              {modal.openLabel && (
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-[#67e097]">
                  {modal.openLabel}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[#f5e7cf]/25 bg-[#2a2420] text-[#fff7ea] hover:bg-[#3a332d] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-[2px] bg-[#120f0d] px-3 py-2 text-xs">
          <span className="uppercase tracking-wider text-[#b7ac9a]">Seu saldo</span>
          <span className="font-mono text-sm font-bold text-[#67e097] tabular-nums">
            R$ {cash.toLocaleString('pt-BR')}
          </span>
        </div>

        {isShop ? (
          <ul className="mt-3 space-y-2 max-h-72 overflow-y-auto pr-1">
            {(modal.items ?? []).map((item) => {
              const canBuy = cash >= item.price;
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-[3px] border border-[#f5e7cf]/18 bg-[#241f1b] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#fff7ea] leading-tight">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#c7bca8] leading-snug">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyShopItem(modal.id, item.id)}
                    className={`shrink-0 rounded-[2px] px-3 py-1.5 font-mono text-xs font-extrabold tabular-nums cursor-pointer ${
                      canBuy
                        ? 'bg-[#f5b841] text-[#171310] hover:bg-[#ffca5c]'
                        : 'bg-[#38322c] text-[#9b9080] cursor-not-allowed'
                    }`}
                  >
                    R$ {item.price}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-[#efe5d5] leading-relaxed">{modal.description}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[2px] border border-[#f5e7cf]/18 bg-[#241f1b] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Vagas extras</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#67e097]">
                  +{modal.bonusGarageSlots ?? 0} garagem
                </p>
              </div>
              <div className="rounded-[2px] border border-[#f5e7cf]/18 bg-[#241f1b] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Situação</p>
                <p className={`mt-0.5 font-bold ${modal.owned ? 'text-[#67e097]' : 'text-[#f5b841]'}`}>
                  {modal.owned ? 'Seu imóvel' : `R$ ${(modal.price ?? 0).toLocaleString('pt-BR')}`}
                </p>
              </div>
            </div>
            {modal.owned ? (
              <button
                type="button"
                onClick={() => onEnterProperty(modal.id)}
                className="w-full rounded-[3px] bg-[#2ecc71] py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#102016] hover:bg-[#3ad97d] cursor-pointer"
              >
                Descansar e Salvar (Vida 100%)
              </button>
            ) : (
              <button
                type="button"
                disabled={cash < (modal.price ?? 0)}
                onClick={() => onBuyProperty(modal.id)}
                className={`w-full rounded-[3px] py-2.5 font-display text-lg font-extrabold uppercase tracking-wider ${
                  cash >= (modal.price ?? 0)
                    ? 'bg-[#f5b841] text-[#171310] hover:bg-[#ffca5c] cursor-pointer'
                    : 'bg-[#38322c] text-[#9b9080] cursor-not-allowed'
                }`}
              >
                Comprar Imóvel · R$ {(modal.price ?? 0).toLocaleString('pt-BR')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
