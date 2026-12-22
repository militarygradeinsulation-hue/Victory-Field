import { useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { CONCESSION_MENU, MERCH_CATALOG } from '../data/parkData';
import type { CartItem, VenueDrawerTab } from '../types/stadium';
import { FoodIllustration, MerchIllustration } from './SvgAssets';

interface VenueDrawerProps {
  activeTab: VenueDrawerTab;
  onChangeTab: (tab: VenueDrawerTab) => void;
  cart: CartItem[];
  onAddToCart: (item: Omit<CartItem, 'quantity'>) => void;
  onUpdateQty: (id: string, variant: string | undefined, delta: number) => void;
  onClearCart: () => void;
  onCheckout: (pickupLocation: string) => void;
  onJumpToVenue: (preset: 'concessions' | 'teamstore') => void;
}

export function VenueDrawer({
  activeTab,
  onChangeTab,
  cart,
  onAddToCart,
  onUpdateQty,
  onClearCart,
  onCheckout,
  onJumpToVenue,
}: VenueDrawerProps) {
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [pickupLocation, setPickupLocation] = useState('Indy Burger Kitchen · Sec. 104');
  const [orderComplete, setOrderComplete] = useState<string | null>(null);
  const [foodFilter, setFoodFilter] = useState<string>('All');
  const [merchFilter, setMerchFilter] = useState<string>('All');

  if (!activeTab) return null;

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const tax = subtotal * 0.07;
  const total = subtotal + tax;

  const stands = ['All', 'Indy Burger Kitchen', 'Hot Corner Dogs', 'Sun King Landing', 'The Knot Hole'];
  const merchCats = ['All', 'Apparel', 'Headwear', 'Souvenirs'];

  const filteredFood = foodFilter === 'All' ? CONCESSION_MENU : CONCESSION_MENU.filter((f) => f.stand === foodFilter);
  const filteredMerch = merchFilter === 'All' ? MERCH_CATALOG : MERCH_CATALOG.filter((m) => m.category === merchFilter);

  const handleCheckout = () => {
    const ticket = `VF-${Math.floor(1000 + Math.random() * 8999)}`;
    setOrderComplete(ticket);
    onCheckout(pickupLocation);
  };

  return (
    <aside
      className="fixed inset-x-2 top-[calc(env(safe-area-inset-top)+4.25rem)] bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:left-auto sm:right-4 sm:top-20 sm:bottom-24 z-30 flex sm:w-[min(420px,92vw)] flex-col overflow-hidden rounded-xl border border-white/14 shadow-2xl"
      style={{ backgroundColor: 'rgba(11, 17, 26, 0.96)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2
            className="text-xl font-bold tracking-wide text-white leading-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {activeTab === 'concessions'
              ? 'Victory Field Concessions'
              : activeTab === 'store'
                ? 'Hot Corner Team Store'
                : 'Game Day Order Tray'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {activeTab === 'concessions'
              ? 'Sample menu & prices — part of the 3D experience, nothing is charged.'
              : activeTab === 'store'
                ? 'Official Indians gear (demo store — nothing is charged).'
                : 'Pickup ready at your chosen concourse window'}
          </p>
        </div>
        <button
          onClick={() => onChangeTab(null)}
          aria-label="Close panel"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setOrderComplete(null);
              onChangeTab('concessions');
              onJumpToVenue('concessions');
            }}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'concessions' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Food & Drinks
          </button>
          <button
            onClick={() => {
              setOrderComplete(null);
              onChangeTab('store');
              onJumpToVenue('teamstore');
            }}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'store' ? 'bg-[#b51e2e] text-white' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Team Store
          </button>
          <button
            onClick={() => onChangeTab('cart')}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium tabular-nums cursor-pointer transition-colors ${
              activeTab === 'cart' ? 'bg-[#d4a34b] text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Tray ({cart.reduce((s, i) => s + i.quantity, 0)})
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="vf-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {activeTab === 'concessions' && (
          <>
            <div className="flex flex-wrap gap-1">
              {stands.map((st) => (
                <button
                  key={st}
                  onClick={() => setFoodFilter(st)}
                  className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    foodFilter === st ? 'bg-white text-slate-950' : 'bg-white/6 text-slate-300 hover:bg-white/14'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {filteredFood.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 border-b border-white/8 pb-3 last:border-b-0"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/5 shrink-0">
                  <FoodIllustration kind={item.iconKey} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white truncate">{item.name}</h3>
                    <span className="font-mono text-xs text-[#fbbf24] tabular-nums shrink-0">
                      ${item.price.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {item.stand} · {item.tag}
                  </p>
                  <p className="mt-1 text-xs text-slate-300 leading-snug">{item.description}</p>
                  <button
                    onClick={() =>
                      onAddToCart({
                        id: item.id,
                        name: item.name,
                        source: item.stand,
                        price: item.price,
                        kind: 'food',
                      })
                    }
                    className="mt-2 rounded-md bg-[#164030] px-3 py-1 text-xs font-medium text-white hover:bg-[#1f5943] transition-colors cursor-pointer"
                  >
                    Add to Order
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

        {activeTab === 'store' && (
          <>
            <div className="flex flex-wrap gap-1">
              {merchCats.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setMerchFilter(cat)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    merchFilter === cat ? 'bg-white text-slate-950' : 'bg-white/6 text-slate-300 hover:bg-white/14'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredMerch.map((item) => {
              const currentSize = selectedSizes[item.id] ?? item.sizes?.[0];
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-3 border-b border-white/8 pb-3 last:border-b-0"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/5 shrink-0">
                    <MerchIllustration kind={item.iconKey} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white truncate">{item.name}</h3>
                      <span className="font-mono text-xs text-[#fbbf24] tabular-nums shrink-0">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {item.store} · {item.category}
                    </p>
                    <p className="mt-1 text-xs text-slate-300 leading-snug">{item.description}</p>
                    {item.sizes && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.sizes.map((sz) => (
                          <button
                            key={sz}
                            onClick={() => setSelectedSizes((prev) => ({ ...prev, [item.id]: sz }))}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-mono cursor-pointer transition-colors ${
                              currentSize === sz
                                ? 'bg-[#b51e2e] text-white'
                                : 'bg-white/8 text-slate-300 hover:bg-white/16'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() =>
                        onAddToCart({
                          id: item.id,
                          name: item.name,
                          source: item.store,
                          price: item.price,
                          kind: 'merch',
                          variant: currentSize,
                        })
                      }
                      className="mt-2 rounded-md bg-[#b51e2e] px-3 py-1 text-xs font-medium text-white hover:bg-[#cf2538] transition-colors cursor-pointer"
                    >
                      Add to Bag
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {activeTab === 'cart' && (
          <>
            {orderComplete ? (
              <div className="flex flex-col items-center py-8 text-center">
                <CheckCircle2 className="h-11 w-11 text-emerald-400" />
                <h3
                  className="mt-3 text-2xl font-bold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Order Confirmed
                </h3>
                <p className="mt-1 font-mono text-sm text-[#fbbf24]">Ticket #{orderComplete}</p>
                <p className="mt-2 max-w-[280px] text-xs text-slate-300">
                  Head to <span className="text-white font-medium">{pickupLocation}</span> for express game-day pickup.
                </p>
                <button
                  onClick={() => {
                    setOrderComplete(null);
                    onChangeTab('concessions');
                  }}
                  className="mt-5 rounded-md bg-[#164030] px-4 py-2 text-xs font-medium text-white hover:bg-[#1e5440] cursor-pointer"
                >
                  Browse More
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Your Victory Field tray is empty. Order hot dogs, snacks, or official Indians gear anytime.
              </div>
            ) : (
              <>
                {cart.map((item) => (
                  <div
                    key={`${item.id}-${item.variant ?? ''}`}
                    className="flex items-center justify-between gap-2 border-b border-white/8 pb-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.source}
                        {item.variant ? ` · Size ${item.variant}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onUpdateQty(item.id, item.variant, -1)}
                        className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/20 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono text-xs tabular-nums">{item.quantity}</span>
                      <button
                        onClick={() => onUpdateQty(item.id, item.variant, 1)}
                        className="rounded bg-white/10 p-1 text-slate-200 hover:bg-white/20 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <span className="w-14 text-right font-mono text-xs text-[#fbbf24] tabular-nums">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}

                <div className="pt-2 space-y-2">
                  <label className="block text-[11px] text-slate-400">Express Pickup Window</label>
                  <select
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="w-full rounded-md border border-white/15 bg-[#121c29] px-3 py-2 text-xs text-white outline-none focus:border-[#d4a34b]"
                  >
                    <option>Indy Burger Kitchen · Sec. 104</option>
                    <option>Hot Corner Dogs · Sec. 102</option>
                    <option>Hot Corner Gift Shop · Sec. 107</option>
                    <option>Authentic OT Team Store · Sec. 117</option>
                    <option>Sun King Landing · LF Corner</option>
                    <option>The Knot Hole · CF Plaza</option>
                  </select>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Cart Checkout Footer */}
      {activeTab === 'cart' && cart.length > 0 && !orderComplete && (
        <div className="border-t border-white/10 px-4 py-3 space-y-2 bg-black/25">
          <div className="flex justify-between text-xs text-slate-400 tabular-nums">
            <span>Subtotal</span>
            <span className="font-mono">${subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-400 tabular-nums">
            <span>Marion County Tax (7%)</span>
            <span className="font-mono">${tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm font-semibold text-white tabular-nums pt-1 border-t border-white/10">
            <span>Total</span>
            <span className="font-mono text-[#fbbf24]">${total.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={onClearCart}
              className="flex items-center justify-center rounded-md border border-white/14 p-2 text-slate-300 hover:bg-white/10 cursor-pointer"
              aria-label="Clear tray"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={handleCheckout}
              className="flex-1 rounded-md bg-[#b51e2e] py-2 text-xs font-semibold text-white hover:bg-[#cf2538] transition-colors cursor-pointer"
            >
              Place Ballpark Order
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
