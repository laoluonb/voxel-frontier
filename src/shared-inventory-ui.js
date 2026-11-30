import './shared-inventory.css';

export function renderSharedInventoryParts({ grid, armor, offhand }, inventory, items, getIcon) {
  grid.replaceChildren();
  for (let index = 0; index < inventory.slots.length; index++) {
    grid.append(createSlot(inventory.slots[index], index, items, getIcon, index === inventory.selected, index < 9 ? index + 1 : null));
  }
  armor.replaceChildren();
  const labels = ['头盔', '胸甲', '护腿', '靴子'];
  inventory.armor.forEach((stack, index) => armor.append(createSlot(stack, index, items, getIcon, false, null, labels[index])));
  offhand.replaceChildren(createSlot(inventory.offhand, 0, items, getIcon, false, null, '副手'));
}

export function renderSharedInventory(container, inventory, items, getIcon) {
  container.replaceChildren();
  const panel = document.createElement('div');
  panel.className = 'shared-inventory-panel';
  const label = document.createElement('div');
  label.className = 'shared-inventory-label';
  label.innerHTML = '<span>物品栏</span><small>与生存世界互通</small>';
  const grid = document.createElement('div');
  grid.className = 'shared-inventory-grid';
  const armor = document.createElement('div');
  armor.className = 'shared-armor-grid';
  const offhand = document.createElement('div');
  offhand.className = 'shared-offhand-slot';
  renderSharedInventoryParts({ grid, armor, offhand }, inventory, items, getIcon);
  const footer = document.createElement('div');
  footer.className = 'shared-inventory-footer';
  footer.append(armor, offhand);
  panel.append(label, grid, footer);
  container.append(panel);
}

function createSlot(stack, index, items, getIcon, selected, number, label) {
  const slot = document.createElement('div');
  slot.className = `slot${stack ? '' : ' empty'}${selected ? ' selected' : ''}`;
  if (label) slot.dataset.label = label;
  if (number) {
    const numberElement = document.createElement('span');
    numberElement.className = 'slot-number';
    numberElement.textContent = String(number);
    slot.append(numberElement);
  }
  if (!stack) return slot;
  const item = items[stack.id];
  const icon = document.createElement('img');
  icon.src = getIcon(stack.id);
  icon.alt = '';
  icon.draggable = false;
  slot.append(icon);
  if (stack.count > 1) {
    const count = document.createElement('span');
    count.className = 'slot-count';
    count.textContent = String(stack.count);
    slot.append(count);
  }
  const durability = Number.isFinite(stack.durability) && item?.durability
    ? ` · 耐久 ${Math.max(0, Math.ceil(stack.durability))}/${item.durability}` : '';
  slot.title = `${item?.name || stack.id} ×${stack.count}${durability}`;
  if (Number.isFinite(stack.durability) && item?.durability) {
    const track = document.createElement('div');
    track.className = 'durability-track';
    const fill = document.createElement('span');
    fill.style.width = `${Math.max(0, Math.min(100, stack.durability / item.durability * 100))}%`;
    track.append(fill);
    slot.append(track);
  }
  return slot;
}
