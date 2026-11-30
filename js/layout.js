export const VIEW_W = 256;
export const VIEW_H = 192;
export const GROUND_Y = 128;

export const BUILDINGS = [
  { id: 'factory', x: 4, w: 58, h: 56, label: 'PLANT', kind: 'factory' },
  { id: 'distributor', x: 68, w: 56, h: 50, label: 'DIST', kind: 'warehouse' },
  { id: 'wholesaler', x: 130, w: 60, h: 58, label: 'WHOL', kind: 'warehouse', you: true },
  { id: 'retailer', x: 198, w: 52, h: 44, label: 'STORE', kind: 'store' },
];

export const TITLE_MENU = { top: 92, stride: 18, count: 3 };
export const LEVEL_MENU = { top: 24, stride: 24, count: 6 };
export const PAUSE_MENU = { top: 46, stride: 18, count: 4 };

export function menuIndexAt(y, menu) {
  const index = Math.floor((y - menu.top) / menu.stride);
  if (index < 0 || index >= menu.count) return -1;
  return index;
}

export function buildingById(id) {
  return BUILDINGS.find((building) => building.id === id);
}
