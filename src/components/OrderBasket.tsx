import { AlertCircle, Trash2 } from 'lucide-react';
import {
  calculatePriceBreakdown,
  formatMoney,
  formatRowAmount,
  formatRowPrice,
  MAX_ORDER_TOTAL_COUNT,
  type SummaryRow,
} from '../utils/order';

interface OrderBasketProps {
  customerName: string;
  selectedRows: SummaryRow[];
  totalCount: number;
  isEditing: boolean;
  saving: boolean;
  nameError: string | null;
  itemsError: string | null;
  onRemoveItem: (itemId: string) => void;
  onClearAll: () => void;
  onSubmit: () => void;
  onCancelEdit: () => void;
}

export function OrderBasket({
  customerName,
  selectedRows,
  totalCount,
  isEditing,
  saving,
  nameError,
  itemsError,
  onRemoveItem,
  onClearAll,
  onSubmit,
  onCancelEdit,
}: OrderBasketProps) {
  const displayName = customerName.trim();
  const pricing = calculatePriceBreakdown(selectedRows);

  return (
    <aside
      aria-label="Your pre-order summary"
      className="hidden lg:block lg:sticky lg:top-20"
    >
      <div className="rounded-xl border border-border-warm bg-white p-5">
        <div className="flex items-baseline justify-between gap-2 border-b border-border-warm pb-3">
          <h2 className="font-display text-lg font-semibold text-espresso">
            {isEditing ? 'Edit Order' : 'Your Order'}
          </h2>
          {selectedRows.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-umber underline-offset-4 hover:text-espresso hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
            >
              Clear items
            </button>
          )}
        </div>

        <p className="mt-3 text-sm text-umber">
          For:{' '}
          <span className="font-medium text-espresso">
            {displayName || 'Enter your name'}
          </span>
        </p>

        {selectedRows.length === 0 ? (
          <div className="my-6 rounded-lg bg-cream px-4 py-6 text-center">
            <p className="text-sm text-umber">
              No items selected yet. Use the + buttons on the menu to build your order.
            </p>
          </div>
        ) : (
          <ul className="my-4 max-h-72 divide-y divide-border-warm/70 overflow-y-auto pr-1">
            {selectedRows.map((row) => (
              <li
                key={row.id}
                className="flex items-start justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-espresso leading-snug">{row.name}</p>
                  <p className="mt-0.5 text-xs text-umber tabular-nums">
                    {row.count} × {formatRowPrice(row)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-medium text-espresso tabular-nums whitespace-nowrap">
                    {formatRowAmount(row)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(row.id)}
                    aria-label={`Remove ${row.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded text-umber transition-colors hover:bg-parchment hover:text-espresso focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-roast"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5 border-t border-border-warm pt-3 text-sm">
          <div className="flex items-center justify-between text-espresso">
            <span className="font-medium">Total items</span>
            <span className="font-semibold tabular-nums">
              {totalCount} / {MAX_ORDER_TOTAL_COUNT}
            </span>
          </div>

          <div className="mt-2 space-y-1 border-t border-border-warm/70 pt-2.5 text-xs text-umber">
            <div className="flex items-center justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums text-espresso">{formatMoney(pricing.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>SGST (2.5%)</span>
              <span className="tabular-nums">{formatMoney(pricing.sgst)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>CGST (2.5%)</span>
              <span className="tabular-nums">{formatMoney(pricing.cgst)}</span>
            </div>
            <div className="flex items-center justify-between font-medium text-espresso/85">
              <span>Total GST (5%)</span>
              <span className="tabular-nums">{formatMoney(pricing.totalGst)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border-warm pt-2.5 text-sm font-bold text-espresso">
            <span>Estimated Total</span>
            <span className="tabular-nums">{formatMoney(pricing.estimatedTotal)}</span>
          </div>

          {pricing.hasMrpItems && (
            <p className="text-[11px] leading-snug text-umber">
              MRP items are excluded from subtotal and GST.
            </p>
          )}
          {totalCount === MAX_ORDER_TOTAL_COUNT && (
            <p className="pt-0.5 text-xs text-umber">
              Maximum {MAX_ORDER_TOTAL_COUNT} items per person reached.
            </p>
          )}
          {totalCount > MAX_ORDER_TOTAL_COUNT && (
            <p className="pt-0.5 text-xs font-medium text-red-700">
              Remove {totalCount - MAX_ORDER_TOTAL_COUNT} item
              {totalCount - MAX_ORDER_TOTAL_COUNT === 1 ? '' : 's'} to stay within the limit of{' '}
              {MAX_ORDER_TOTAL_COUNT}.
            </p>
          )}
        </div>

        {(nameError || itemsError) && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              {nameError && <p>{nameError}</p>}
              {itemsError && <p>{itemsError}</p>}
            </div>
          </div>
        )}

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={saving}
            onClick={onSubmit}
            className="w-full rounded-lg bg-roast px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-roast-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast disabled:opacity-60"
          >
            {saving
              ? 'Saving...'
              : isEditing
                ? 'Save changes'
                : 'Submit Order'}
          </button>
          {isEditing && (
            <button
              type="button"
              disabled={saving}
              onClick={onCancelEdit}
              className="w-full rounded-lg border border-border-warm bg-white px-4 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment disabled:opacity-60"
            >
              Cancel editing
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
