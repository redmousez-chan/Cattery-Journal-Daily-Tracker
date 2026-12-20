import type { ShoppingCategory, ShoppingItem, ShoppingScope } from '../types/journal';

export interface UnifiedShoppingDisplayItem {
  id: string;
  name: string;
  quantity?: string;
  estimatedPrice?: number;
  category: ShoppingCategory;
  scope: ShoppingScope;
  checked: boolean;
  createdAt: string;
  familyHouseItemId?: string;
  /** True when backed directly by FamilyRoom.sharedHouseList (Single Source of Truth) */
  isFamilyHouseItem?: boolean;
  houseKind?: 'shopping' | 'meal';
  addedByName?: string;
  createdByName?: string;
  checkedByName?: string;
}

const PRICE_PATTERN = /\d[\d,.]*\s*(?:บาท|฿|บ\.|thb|baht)?/gi;
const QTY_UNIT_PATTERN =
  /\b\d+\s*(?:pcs?|packs?|bottles?|boxes?|bags?|kg|g|ml|l)\b|\d+\s*(?:ชิ้น|อัน|แพ็ค|แพ็ก|ห่อ|ขวด|กล่อง|ถุง|ม้วน|กิโล|กก\.|ลิตร|ถัง|ซอง|กระป๋อง|แผง)/gi;
const PURCHASE_NOISE_PATTERN =
  /(?:แวะซื้อ|ไปซื้อ|สั่งซื้อ|ซื้อของ|ซื้อ|สั่ง|จ่ายค่า|จ่าย|ค่า|ที่เซเว่น|ที่โลตัส|ที่บิ๊กซี|ที่ตลาด|เซเว่น|โลตัส|บิ๊กซี|7-11|bought|purchase|purchased|paid\s+for|buy|get|got)/gi;

/**
 * Normalize an expense description or shopping item title for flexible matching.
 * Example: "ซื้อถุงขยะ 100บาท" -> "ถุงขยะ", "ซื้อทิชชู่ 190 บาท" -> "ทิชชู่".
 */
export function normalizeShoppingMatchText(raw: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(QTY_UNIT_PATTERN, ' ')
    .replace(PRICE_PATTERN, ' ')
    .replace(PURCHASE_NOISE_PATTERN, ' ')
    .replace(/[()[\]{}"'.,!?·•:;/\\\-–—+฿$#@]/g, ' ')
    .replace(/\s+/g, '')
    .trim();
}

/**
 * Flexible matcher comparing an expense description (e.g. "ซื้อถุงขยะ 100บาท")
 * against an unchecked shopping list item title (e.g. "ถุงขยะ").
 */
export function doesExpenseMatchShoppingItem(
  expenseText: string,
  shoppingItemName: string
): boolean {
  const rawExpense = (expenseText || '').trim().toLowerCase();
  const rawItem = (shoppingItemName || '').trim().toLowerCase();
  if (!rawExpense || !rawItem) return false;

  const cleanExpense = normalizeShoppingMatchText(expenseText);
  const cleanItem = normalizeShoppingMatchText(shoppingItemName);

  if (cleanItem.length >= 2 && cleanExpense.length >= 2) {
    if (cleanExpense === cleanItem) return true;
    if (cleanExpense.includes(cleanItem)) return true;
    if (cleanExpense.length >= 3 && cleanItem.includes(cleanExpense)) return true;
  }

  // Fallback for raw exact/substring match (e.g. brand names with numbers)
  const compactRawExpense = rawExpense.replace(/\s+/g, '');
  const compactRawItem = rawItem.replace(/\s+/g, '');
  if (compactRawItem.length >= 2 && compactRawExpense.includes(compactRawItem)) {
    return true;
  }

  return false;
}

/**
 * Deduplicate unified shopping items by ID and normalized (name + scope + houseKind).
 * Earlier items in the input array take precedence (pass live FamilyRoom items first so they always win).
 */
export function deduplicateShoppingItems(
  items: UnifiedShoppingDisplayItem[]
): UnifiedShoppingDisplayItem[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const result: UnifiedShoppingDisplayItem[] = [];

  for (const item of items) {
    const idKey = item.id?.trim();
    const normName = (item.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!normName) continue;
    const scopeKey: ShoppingScope = item.scope === 'family' ? 'family' : 'personal';
    const kindKey = item.houseKind || 'shopping';
    const dedupeKey = `${scopeKey}::${kindKey}::${normName}`;

    if (idKey && seenIds.has(idKey)) continue;
    if (seenKeys.has(dedupeKey)) continue;

    if (idKey) seenIds.add(idKey);
    seenKeys.add(dedupeKey);
    result.push(item);
  }

  return result;
}

/**
 * Convert a personal ShoppingItem into a UnifiedShoppingDisplayItem.
 */
export function mapLocalShoppingItem(item: ShoppingItem): UnifiedShoppingDisplayItem {
  return {
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    estimatedPrice: item.estimatedPrice,
    category: item.category || 'other',
    scope: item.scope === 'family' ? 'family' : 'personal',
    checked: Boolean(item.checked),
    createdAt: item.createdAt,
    familyHouseItemId: item.familyHouseItemId,
    isFamilyHouseItem: false,
    houseKind: 'shopping',
  };
}
