import { Minus, Plus } from 'lucide-react';
import type { MenuItem } from '../data/menu';
import { formatCurrency, MAX_ORDER_TOTAL_COUNT } from '../utils/order';

interface MenuItemRowProps {
  item: MenuItem;
  quantity: number;
  remainingSlots: number;
  isHealthy: boolean;
  locked?: boolean;
  onChangeQuantity: (itemId: string, nextQty: number) => void;
}

export function MenuItemRow({
  item,
  quantity,
  remainingSlots,
  isHealthy,
  locked = false,
  onChangeQuantity,
}: MenuItemRowProps) {
  const isSelected = quantity > 0;
  const maxForThisItem = Math.min(MAX_ORDER_TOTAL_COUNT, quantity + remainingSlots);
  const canIncrease = remainingSlots > 0 && quantity < MAX_ORDER_TOTAL_COUNT;

  const handleInputChange = (raw: string) => {
    if (raw === '') {
      onChangeQuantity(item.id, 0);
      return;
    }
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      onChangeQuantity(item.id, Math.max(0, Math.min(maxForThisItem, parsed)));
    }
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 py-3.5 transition-colors ${
        isSelected
          ? isHealthy
            ? 'bg-leaf-soft/65 -mx-4 px-4 sm:-mx-5 sm:px-5'
            : 'bg-parchment/60 -mx-4 px-4 sm:-mx-5 sm:px-5'
          : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium leading-snug text-espresso">
          {item.name}
        </p>
        {!locked && (
          <p className="mt-0.5 text-sm text-umber tabular-nums">
            {item.priceLabel ?? formatCurrency(item.price)}
          </p>
        )}
      </div>

      {locked ? (
        <p className="shrink-0 text-sm font-semibold text-espresso tabular-nums whitespace-nowrap">
          {item.priceLabel ?? formatCurrency(item.price)}
        </p>
      ) : (
      <div
        className="flex shrink-0 items-center"
        role="group"
        aria-label={`Quantity for ${item.name}`}
      >
        <button
          type="button"
          onClick={() => onChangeQuantity(item.id, quantity - 1)}
          disabled={quantity === 0}
          aria-label={`Decrease ${item.name}`}
          className="flex h-10 w-10 items-center justify-center rounded-l-md border border-border-warm bg-white text-espresso transition-colors hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-35 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-roast"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={maxForThisItem}
          value={quantity}
          onChange={(e) => handleInputChange(e.target.value)}
          aria-label={`${item.name} quantity`}
          className={`h-10 w-12 border-y border-border-warm text-center text-sm font-semibold tabular-nums focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-roast ${
            isSelected
              ? isHealthy
                ? 'bg-leaf text-white border-leaf'
                : 'bg-roast text-white border-roast'
              : 'bg-white text-espresso'
          }`}
        />

        <button
          type="button"
          onClick={() => onChangeQuantity(item.id, quantity + 1)}
          disabled={!canIncrease}
          aria-label={`Increase ${item.name}`}
          title={!canIncrease ? `Maximum ${MAX_ORDER_TOTAL_COUNT} items per person` : undefined}
          className="flex h-10 w-10 items-center justify-center rounded-r-md border border-border-warm bg-white text-espresso transition-colors hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-35 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-roast"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      )}
    </div>
  );
}
