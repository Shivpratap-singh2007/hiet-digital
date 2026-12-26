import React, { useRef, useState } from 'react';
import { Coffee, Plus, Minus, ShoppingBag } from 'lucide-react';
import { ALLOWED_CANTEEN_SLOTS } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useCampusSnapshot } from '@/hooks/useCampusData';
import { createIdempotencyKey } from '@/lib/resilience';
import { campusService } from '@/services/campusService';
import type { CanteenStatus } from '@/types';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SkeletonBlock,
} from '@/components/ui/Primitives';

const STEPS: CanteenStatus[] = ['placed', 'preparing', 'ready', 'collected'];

export const CanteenPage: React.FC = () => {
  const { user } = useAuth();
  const { activeRole } = useRole();
  const { data: snapshot, isLoading } = useCampusSnapshot();
  const { pushToast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'Beverages' | 'Snacks' | 'Meals'>('ALL');
  const [recessSlot, setRecessSlot] = useState<string>(ALLOWED_CANTEEN_SLOTS[1]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const checkoutKeyRef = useRef<string>(createIdempotencyKey('canteen_order'));

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState(40);
  const [newCategory, setNewCategory] = useState<'Beverages' | 'Snacks' | 'Meals'>('Snacks');

  if (isLoading || !snapshot || !user) {
    return <SkeletonBlock className="h-72" />;
  }

  const isCounterStaff = activeRole === 'admin' || activeRole === 'library_staff';
  const filteredMenu = snapshot.canteenMenu.filter(
    (m) => categoryFilter === 'ALL' || m.category === categoryFilter
  );
  const visibleOrders = isCounterStaff
    ? snapshot.canteenOrders
    : snapshot.canteenOrders.filter((o) => o.userId === user.id);

  const addQty = (itemId: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[itemId] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const cartItems = Object.entries(cart)
    .map(([itemId, qty]) => {
      const item = snapshot.canteenMenu.find((m) => m.id === itemId);
      if (!item || qty <= 0 || !item.isAvailable) return null;
      return { itemId, name: item.name, qty, priceInr: item.priceInr };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const cartTotal = cartItems.reduce((sum, i) => sum + i.priceInr * i.qty, 0);

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    const order = campusService.placeCanteenOrder({
      userId: user.id,
      customerName: user.fullName,
      recessSlot,
      items: cartItems,
      idempotencyKey: checkoutKeyRef.current,
    });
    // Rotate key only after a distinct checkout clears the cart
    checkoutKeyRef.current = createIdempotencyKey('canteen_order');
    setCart({});
    pushToast('Order Placed', `Express Pickup Token ${order.tokenCode} generated!`, 'success');
  };

  const handleToggleStock = (itemId: string) => {
    campusService.mutate((draft) => {
      const item = draft.canteenMenu.find((m) => m.id === itemId);
      if (item) item.isAvailable = !item.isAvailable;
    });
    pushToast('Stock Updated', 'Menu availability updated live.', 'info');
  };

  const handleAddMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    campusService.mutate((draft) => {
      draft.canteenMenu.push({
        id: `cm-${Date.now()}`,
        name: newName,
        category: newCategory,
        priceInr: Math.max(5, newPrice),
        prepMinutes: 5,
        isAvailable: true,
      });
    });
    pushToast('Menu Item Added', newName, 'success');
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Canteen Zero-Queue Pre-Order"
        subtitle="Select your recess slot, order ahead, and show #CAN-xxxx token at the express counter"
        badge="Feature 16"
      />

      {isCounterStaff && (
        <Card className="p-4">
          <form onSubmit={handleAddMenuItem} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New Menu Item" required />
            <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value as typeof newCategory)}>
              <option value="Beverages">Beverages</option>
              <option value="Snacks">Snacks</option>
              <option value="Meals">Meals</option>
            </Select>
            <Input type="number" min={5} value={newPrice} onChange={(e) => setNewPrice(Number(e.target.value))} placeholder="Price Rs." />
            <Button type="submit" variant="primary">
              <Plus className="w-4 h-4" /> Add Dish
            </Button>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Menu Catalog */}
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <h2 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#0A192F]" /> Daily Campus Menu
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'Beverages', 'Snacks', 'Meals'] as const).map((cat) => (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={categoryFilter === cat ? 'primary' : 'outline'}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredMenu.map((item) => {
              const qty = cart[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3 ${
                    !item.isAvailable ? 'opacity-65' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone="neutral">{item.category}</Badge>
                      {!item.isAvailable && <Badge tone="critical">Sold Out</Badge>}
                    </div>
                    <p className="text-xs font-extrabold text-[#090D16] mt-1.5">{item.name}</p>
                    <p className="font-mono text-[11px] font-bold text-[#172A46] mt-0.5">
                      Rs. {item.priceInr} • ~{item.prepMinutes}m prep
                    </p>
                    {isCounterStaff && (
                      <button
                        type="button"
                        onClick={() => handleToggleStock(item.id)}
                        className="text-[10px] font-bold text-[#172A46] underline mt-1"
                      >
                        Mark {item.isAvailable ? 'Sold Out' : 'Available'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {qty > 0 && (
                      <>
                        <Button type="button" size="sm" variant="outline" onClick={() => addQty(item.id, -1)}>
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="font-mono text-xs font-extrabold w-5 text-center">{qty}</span>
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={!item.isAvailable}
                      onClick={() => addQty(item.id, 1)}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Cart & Express Token Tray */}
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#090D16] border-b border-[#E2E8F0] pb-2.5 flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-[#0A192F]" /> Express Pickup Tray
          </h2>
          <div>
            <label className="block text-[11px] font-bold text-[#475569] mb-1">Recess Pickup Slot</label>
            <Select value={recessSlot} onChange={(e) => setRecessSlot(e.target.value)}>
              {ALLOWED_CANTEEN_SLOTS.map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </Select>
          </div>

          {cartItems.length === 0 ? (
            <p className="text-xs text-[#475569] py-4">Add items from the menu to reserve your token.</p>
          ) : (
            <div className="space-y-2">
              {cartItems.map((ci) => (
                <div key={ci.itemId} className="flex items-center justify-between text-xs">
                  <span>{ci.qty}× {ci.name}</span>
                  <span className="font-mono font-bold">Rs. {ci.qty * ci.priceInr}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-extrabold">
                <span>Total</span>
                <span className="font-mono">Rs. {cartTotal}</span>
              </div>
              <Button type="button" variant="dark" className="w-full mt-2" onClick={handleCheckout}>
                Generate Express #CAN Token
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Live Order Counter Queue */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <h2 className="text-sm font-extrabold text-[#090D16]">
            {isCounterStaff ? 'Counter Live Order Queue' : 'My Canteen Orders & Express Tokens'}
          </h2>
          <Badge tone="navy">{visibleOrders.length} Orders</Badge>
        </div>

        {visibleOrders.length === 0 ? (
          <p className="text-xs text-[#475569] py-3">No canteen orders placed yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleOrders.map((order) => {
              const stepIdx = STEPS.indexOf(order.status);
              return (
                <div key={order.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#0A192F]">{order.tokenCode}</span>
                    <Badge
                      tone={
                        order.status === 'ready' || order.status === 'collected'
                          ? 'safe'
                          : order.status === 'cancelled'
                          ? 'critical'
                          : order.status === 'preparing'
                          ? 'pending'
                          : 'navy'
                      }
                    >
                      {order.status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-xs font-bold text-[#090D16]">
                    {order.customerName} • Rs. {order.totalInr}
                  </p>
                  <p className="text-[11px] text-[#475569]">{order.recessSlot}</p>
                  <p className="text-[11px] text-[#090D16]">
                    {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                  </p>

                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-4 gap-1 pt-1">
                      {STEPS.map((st, idx) => (
                        <div
                          key={st}
                          className={`text-center py-1 rounded text-[9px] font-bold uppercase ${
                            idx <= stepIdx
                              ? 'bg-[#0A192F] text-white'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {st}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200">
                    {!isCounterStaff && order.status === 'placed' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          campusService.updateCanteenOrderStatus(order.id, 'cancelled');
                          pushToast('Order Cancelled', `${order.tokenCode} cancelled.`, 'info');
                        }}
                      >
                        Cancel Order
                      </Button>
                    )}
                    {isCounterStaff &&
                      STEPS.map((st) => (
                        <Button
                          key={st}
                          type="button"
                          size="sm"
                          variant={order.status === st ? 'primary' : 'outline'}
                          onClick={() => {
                            campusService.updateCanteenOrderStatus(order.id, st);
                            pushToast('Counter Status Updated', `${order.tokenCode} → ${st.toUpperCase()}`, 'info');
                          }}
                        >
                          {st}
                        </Button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
