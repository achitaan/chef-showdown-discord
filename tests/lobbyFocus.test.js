import test from 'node:test';
import assert from 'node:assert/strict';
import { captureLobbyFocus, restoreLobbyFocus } from '../client/src/ui/lobbyFocus.js';

// Model only LobbyUI's replacement boundary: each render has entirely new nodes,
// and removing the focused node returns focus to body until the Back hook runs.
function lobby() {
  const doc = { body: {} };
  const updates = [];
  doc.activeElement = doc.body;
  const root = { ownerDocument: doc };
  function layer(entries) {
    const nodes = entries.map(([dataset, props]) => Object.assign(new EventTarget(), {
      dataset, ...props,
      focus() { if (!this.disabled) doc.activeElement = this; },
      setSelectionRange(start, end, direction) {
        this.selectionStart = start;
        this.selectionEnd = end;
        this.selectionDirection = direction;
      },
    }));
    return {
      nodes,
      contains(el) { return el === this || nodes.includes(el); },
      querySelectorAll() { return nodes; },
      querySelector(selector) {
        if (selector === '#chef-name-input') return nodes.find(el => el.id === 'chef-name-input');
        if (selector === '.lh-start') return nodes.find(el => el.classList?.contains('lh-start'));
        return nodes.find(el => !el.disabled && (!selector.includes('open-picker') || el.dataset.openPicker));
      },
    };
  }
  function render({ picker = false, drawer = false, back = false, disableStage = false, outside = false, cta = 'manage-teams', name = 'Old name' } = {}) {
    const prev = root.querySelector && captureLobbyFocus(root);
    if (root.contains?.(doc.activeElement)) {
      doc.activeElement.dispatchEvent(new Event('blur'));
      doc.activeElement = doc.body;
    }
    const home = layer([[{ openPicker: 'classic' }], [{ openPicker: 'versus_shared' }],
      [{ action: 'open-chef' }], [{ action: 'open-chef' }], [{ action: 'toggle-music' }]]);
    const pick = picker && layer([[{ action: 'close-picker' }], [{ stage: 'a' }],
      [{ stage: 'b' }, { disabled: disableStage }], [{ action: cta }, { classList: { contains: name => name === 'lh-start' } }]]);
    const draw = drawer && layer([[{ closeDrawer: '1' }], [{ species: 'cat' }],
      [{}, { id: 'chef-name-input', value: name, defaultValue: name, selectionStart: 0, selectionEnd: 0 }]]);
    // Same change-to-profile callback boundary as LobbyUI._bindEvents.
    if (draw) draw.nodes[2].addEventListener('change', event => {
      const value = event.target.value.trim();
      if (value) updates.push({ name: value });
    });
    const children = [home, pick, draw].filter(Boolean);
    const layers = { '.lh-picker': pick, '.lh-drawer': draw, '.lh': { children } };
    const all = layer([]);
    all.nodes.push(...children.flatMap(child => child.nodes));
    Object.assign(root, all, { querySelector: selector => layers[selector] ?? all.querySelector(selector) });
    if (back) pick.nodes[0].focus();
    if (outside) doc.activeElement = outside;
    if (prev) restoreLobbyFocus(root, prev);
    return { home, pick, draw };
  }
  return { doc, render, updates };
}

test('preserves the exact lobby action and never claims unrelated focus', () => {
  const { doc, render } = lobby();
  render().home.nodes[4].focus();
  assert.equal(render().home.nodes[4], doc.activeElement);
  const modal = {};
  render({ outside: modal });
  render();
  assert.equal(doc.activeElement, modal);
  doc.activeElement = doc.body;
  render();
  assert.equal(doc.activeElement, doc.body);
});

test('honors explicit Back focus, restores stage on updates and original launcher on Back', () => {
  const { doc, render } = lobby();
  render().home.nodes[1].focus();
  const opened = render({ picker: true, back: true });
  assert.equal(doc.activeElement, opened.pick.nodes[0]);
  assert.equal(opened.home.inert, true);
  opened.pick.nodes[2].focus();
  assert.equal(render({ picker: true }).pick.nodes[2], doc.activeElement);
  assert.equal(render({ picker: true, disableStage: true }).pick.nodes[0], doc.activeElement);
  assert.equal(render().home.nodes[1], doc.activeElement);
});

test('Escape unwinds drawer then picker to their distinct launchers after rerenders', () => {
  const { doc, render } = lobby();
  render().home.nodes[1].focus();
  render({ picker: true, back: true }).pick.nodes[3].focus();
  const opened = render({ picker: true, drawer: true });
  assert.equal(opened.draw.nodes[0], doc.activeElement);
  assert.equal(opened.pick.inert, true);
  assert.equal(opened.draw.inert, false);
  opened.draw.nodes[1].focus();
  assert.equal(render({ picker: true, drawer: true }).draw.nodes[1], doc.activeElement);
  assert.equal(render({ picker: true, cta: 'start-game' }).pick.nodes[3], doc.activeElement);
  assert.equal(render().home.nodes[1], doc.activeElement);
});

test('draft survives repeated replacements and commits once on actual blur', () => {
  const { doc, render, updates } = lobby();
  render().home.nodes[3].focus();
  const field = render({ drawer: true }).draw.nodes[2];
  Object.assign(field, { value: 'New name', selectionStart: 2, selectionEnd: 5, selectionDirection: 'backward' });
  field.focus();
  render({ drawer: true });
  const next = render({ drawer: true }).draw.nodes[2];
  assert.deepEqual(updates, []);
  assert.equal(next, doc.activeElement);
  assert.equal(next.value, 'New name');
  assert.deepEqual([next.selectionStart, next.selectionEnd, next.selectionDirection], [2, 5, 'backward']);
  next.dispatchEvent(new Event('blur'));
  assert.deepEqual(updates, [{ name: 'New name' }]);
  assert.equal(render().home.nodes[3], doc.activeElement);
  assert.equal(updates.length, 1);
});

test('native change after further editing supersedes the restored draft', () => {
  const { render, updates } = lobby();
  render().home.nodes[2].focus();
  const field = render({ drawer: true }).draw.nodes[2];
  field.focus();
  field.value = 'Draft';
  const next = render({ drawer: true }).draw.nodes[2];
  next.value = 'Final';
  next.dispatchEvent(new Event('change'));
  next.dispatchEvent(new Event('blur'));
  assert.deepEqual(updates, [{ name: 'Final' }]);
});

test('untouched name accepts profile refreshes without submitting', () => {
  const { render, updates } = lobby();
  render().home.nodes[2].focus();
  render({ drawer: true }).draw.nodes[2].focus();
  const next = render({ drawer: true, name: 'Updated' }).draw.nodes[2];
  assert.equal(next.value, 'Updated');
  next.dispatchEvent(new Event('blur'));
  assert.deepEqual(updates, []);
});
