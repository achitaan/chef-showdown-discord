// Keep a separate return address for each layer, including a drawer over a picker.
// Key by the actual dialog so leaving the lobby drops any stale return address.
const launchers = new WeakMap();
const nameFields = new WeakMap();
const controls = 'button, input, select';
const keys = ['openPicker', 'stage', 'level', 'sdMode', 'mode', 'page', 'species', 'hat', 'closeDrawer', 'action'];

function watchNameField(input) {
  const state = { committed: input.defaultValue, replacing: false };
  nameFields.set(input, state);
  // Run before LobbyUI's change handler, which may itself trigger a render.
  input.addEventListener('change', event => {
    if (state.replacing) event.stopImmediatePropagation();
    else state.committed = input.value;
  }, true);
}

function address(el, scope) {
  if (el.id) return { id: el.id };
  // Joining a room or balancing teams can change the footer CTA's action in place.
  if (el.classList?.contains('lh-start')) return { footer: true };
  const key = keys.find(k => el.dataset[k] != null);
  if (!key) return null;
  const value = el.dataset[key];
  // The chef portrait and the stage hit area share an action, as do crew launchers.
  const peers = [...scope.querySelectorAll(controls)].filter(node => node.dataset[key] === value);
  return { key, value, index: peers.indexOf(el) };
}

function locate(scope, target) {
  if (!target) return null;
  if (target.footer) return scope.querySelector('.lh-start');
  const nodes = [...scope.querySelectorAll(controls)];
  if (target.id) return nodes.find(el => el.id === target.id);
  return nodes.filter(el => el.dataset[target.key] === target.value)[target.index];
}

export function captureLobbyFocus(root) {
  const picker = root.querySelector('.lh-picker');
  const drawer = root.querySelector('.lh-drawer');
  const scope = drawer || picker || root;
  const active = root.ownerDocument.activeElement;
  const inside = active && scope.contains(active);
  const target = inside ? address(active, scope) : null;
  const selection = inside && typeof active.selectionStart === 'number'
    ? { value: active.value, start: active.selectionStart, end: active.selectionEnd, direction: active.selectionDirection }
    : null;
  if (selection && active.id === 'chef-name-input') {
    const state = nameFields.get(active);
    selection.dirty = active.value !== (state?.committed ?? active.defaultValue);
    // Some engines fire blur while innerHTML removes the old focused node.
    if (state) state.replacing = true;
  }
  return {
    picker: !!picker, drawer: !!drawer, target, selection,
    pickerLauncher: launchers.get(picker), drawerLauncher: launchers.get(drawer),
  };
}

export function restoreLobbyFocus(root, prev) {
  const picker = root.querySelector('.lh-picker');
  const drawer = root.querySelector('.lh-drawer');
  const dialog = drawer || picker;
  if (picker) launchers.set(picker, prev.picker ? prev.pickerLauncher : prev.target);
  if (drawer) launchers.set(drawer, prev.drawer ? prev.drawerLauncher : prev.target);
  const name = drawer && drawer.querySelector('#chef-name-input');
  if (name) watchNameField(name);

  if (dialog) {
    // The lobby is rebuilt wholesale; only the foreground layer should be tabbable.
    for (const child of root.querySelector('.lh').children) child.inert = !child.contains(dialog);
  }
  const doc = root.ownerDocument;
  // Respect the picker's explicit Back focus and unrelated modal / page focus.
  if (doc.activeElement && doc.activeElement !== doc.body && doc.activeElement !== doc.documentElement) return;

  const closingPicker = prev.picker && !picker;
  const closingDrawer = prev.drawer && !drawer;
  const opening = (drawer && !prev.drawer) || (picker && !prev.picker);
  const target = closingPicker ? prev.pickerLauncher : closingDrawer ? prev.drawerLauncher : prev.target;
  if (!target && !opening && !closingDrawer && !closingPicker) return;

  const scope = dialog || root;
  const next = !opening && locate(scope, target);
  if (next && !next.disabled) {
    if (prev.selection && target === prev.target) {
      const { value, start, end, direction } = prev.selection;
      if (next !== name || prev.selection.dirty) next.value = value;
      if (next === name && prev.selection.dirty) {
        // Assigning .value doesn't arm native change. Only bridge the lost edit;
        // a later native change will already have updated the committed value.
        const state = nameFields.get(next);
        next.addEventListener('blur', () => {
          if (!state.replacing && next.value !== state.committed) {
            next.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, { once: true });
      }
      next.setSelectionRange(start, end, direction);
    }
    next.focus();
  }
  // Missing or disabled control (e.g. host changed): use Close / Back in a dialog.
  if (!scope.contains(doc.activeElement)) {
    const fallback = dialog ? dialog.querySelector('button:not(:disabled)')
      : root.querySelector('[data-open-picker]:not(:disabled)') || root.querySelector('button:not(:disabled)');
    fallback?.focus();
  }
}
