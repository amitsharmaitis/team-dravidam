import type { MenuCategory, MenuItem } from '../data/menu';
import type { OrderQuantities } from '../utils/order';
import { MenuItemRow } from './MenuItemRow';

interface MenuCategorySectionProps {
  category: MenuCategory;
  quantities: OrderQuantities;
  remainingSlots: number;
  locked?: boolean;
  onChangeQuantity: (itemId: string, nextQty: number) => void;
}

interface GroupedBlock {
  groupLabel: string | null;
  items: MenuItem[];
}

function groupCategoryItems(items: MenuItem[]): GroupedBlock[] {
  const blocks: GroupedBlock[] = [];
  for (const item of items) {
    const label = item.group ?? null;
    const prev = blocks[blocks.length - 1];
    if (prev && prev.groupLabel === label) {
      prev.items.push(item);
    } else {
      blocks.push({ groupLabel: label, items: [item] });
    }
  }
  return blocks;
}

export function MenuCategorySection({
  category,
  quantities,
  remainingSlots,
  locked = false,
  onChangeQuantity,
}: MenuCategorySectionProps) {
  const isHealthy = category.accent === 'healthy';
  const blocks = groupCategoryItems(category.items);
  const selectedInCategory = category.items.reduce(
    (sum, item) => sum + (quantities[item.id] ?? 0),
    0
  );

  return (
    <section
      id={`cat-${category.id}`}
      aria-labelledby={`heading-${category.id}`}
      className={`scroll-mt-32 rounded-xl border bg-white p-4 sm:p-5 ${
        isHealthy ? 'border-leaf/35' : 'border-border-warm'
      }`}
    >
      <div
        className={`flex items-baseline justify-between gap-4 border-b pb-3 ${
          isHealthy ? 'border-leaf/25' : 'border-border-warm'
        }`}
      >
        <h2
          id={`heading-${category.id}`}
          className={`font-display text-xl font-semibold tracking-tight ${
            isHealthy ? 'text-leaf-dark' : 'text-espresso'
          }`}
        >
          {category.title}
        </h2>
        <span className="text-xs text-umber tabular-nums whitespace-nowrap shrink-0">
          {!locked && selectedInCategory > 0
            ? `${selectedInCategory} selected`
            : `${category.items.length} options`}
        </span>
      </div>

      <div className="divide-y divide-border-warm/80">
        {blocks.map((block, blockIndex) => {
          if (!block.groupLabel) {
            return block.items.map((item) => (
              <MenuItemRow
                key={item.id}
                item={item}
                quantity={quantities[item.id] ?? 0}
                remainingSlots={remainingSlots}
                isHealthy={isHealthy}
                locked={locked}
                onChangeQuantity={onChangeQuantity}
              />
            ));
          }

          return (
            <div key={`${block.groupLabel}-${blockIndex}`} className="pt-3.5">
              <p className="mb-1 text-xs font-semibold tracking-wide text-roast">
                {block.groupLabel}
              </p>
              <div className="divide-y divide-border-warm/60">
                {block.items.map((item) => (
                  <MenuItemRow
                    key={item.id}
                    item={item}
                    quantity={quantities[item.id] ?? 0}
                    remainingSlots={remainingSlots}
                    isHealthy={isHealthy}
                    locked={locked}
                    onChangeQuantity={onChangeQuantity}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
