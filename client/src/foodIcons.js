// Crisp, self-contained inline SVG illustrations for every Chef Showdown dish & ingredient.
// 100% Discord Activity CSP-safe and super legible at small ticket sizes and large recipe cards!

import { ITEMS } from '@shared/recipes.js';

function svgWrap(inner, bg = 'none') {
  return `<svg viewBox="0 0 48 48" class="food-svg" aria-hidden="true">${bg !== 'none' ? `<circle cx="24" cy="24" r="22" fill="${bg}"/>` : ''}${inner}</svg>`;
}

const CUSTOM_SVGS = {
  // === BURGER DINER ===
  bun: svgWrap(`
    <ellipse cx="24" cy="31" rx="16" ry="6" fill="#d99342"/>
    <path d="M8 26 C8 14, 40 14, 40 26 Z" fill="#f0b25c" stroke="#b9752a" stroke-width="1.5"/>
    <ellipse cx="18" cy="19" rx="1.6" ry="0.9" fill="#fff7dd"/>
    <ellipse cx="25" cy="17" rx="1.6" ry="0.9" fill="#fff7dd"/>
    <ellipse cx="31" cy="20" rx="1.6" ry="0.9" fill="#fff7dd"/>
  `),
  raw_patty: svgWrap(`
    <ellipse cx="24" cy="27" rx="16" ry="8" fill="#c74b57"/>
    <ellipse cx="24" cy="24" rx="16" ry="7" fill="#e56b77" stroke="#ad3945" stroke-width="1.5"/>
    <circle cx="19" cy="23" r="1.4" fill="#f7bfc4"/><circle cx="28" cy="25" r="1.6" fill="#f7bfc4"/>
  `),
  cooked_patty: svgWrap(`
    <ellipse cx="24" cy="27" rx="16" ry="8" fill="#4f2915"/>
    <ellipse cx="24" cy="24" rx="16" ry="7" fill="#733d20" stroke="#3f1e0e" stroke-width="1.5"/>
    <path d="M13 22 L20 27 M21 20 L28 26 M29 21 L35 25" stroke="#331609" stroke-width="2" stroke-linecap="round"/>
  `),
  cheese: svgWrap(`
    <polygon points="8,29 24,15 40,24 24,36" fill="#ffd54f" stroke="#e09f00" stroke-width="1.5"/>
    <circle cx="22" cy="25" r="2.2" fill="#f2b200"/>
    <circle cx="29" cy="24" r="1.5" fill="#f2b200"/>
  `),
  lettuce: svgWrap(`
    <circle cx="24" cy="24" r="14" fill="#52b755" stroke="#2d7a31" stroke-width="1.5"/>
    <path d="M15 22 Q24 14 33 22 Q24 28 15 22 Z" fill="#81d47e"/>
    <path d="M18 30 Q25 24 32 30" fill="none" stroke="#2d7a31" stroke-width="1.5"/>
  `),
  chopped_lettuce: svgWrap(`
    <ellipse cx="24" cy="29" rx="16" ry="7" fill="#3a943e"/>
    <path d="M11 26 L18 19 L23 27 L30 18 L37 26 L31 32 L17 32 Z" fill="#74d672" stroke="#2d7a31" stroke-width="1.3"/>
  `),
  tomato: svgWrap(`
    <circle cx="24" cy="26" r="13" fill="#e53935" stroke="#b71c1c" stroke-width="1.5"/>
    <path d="M24 12 L21 17 L24 16 L27 17 Z" fill="#43a047"/>
    <ellipse cx="19" cy="22" rx="3" ry="1.8" fill="#ff8a80" opacity="0.65"/>
  `),
  chopped_tomato: svgWrap(`
    <circle cx="19" cy="27" r="9.5" fill="#e53935" stroke="#b71c1c" stroke-width="1.4"/>
    <circle cx="19" cy="27" r="6" fill="#ff7961"/>
    <circle cx="30" cy="23" r="9.5" fill="#ef5350" stroke="#b71c1c" stroke-width="1.4"/>
    <circle cx="30" cy="23" r="6" fill="#ff8a80"/>
  `),
  raw_fries: svgWrap(`
    <rect x="13" y="14" width="5" height="22" rx="2" fill="#f3d68b" stroke="#c7a554" stroke-width="1.2" transform="rotate(-10 15 25)"/>
    <rect x="21" y="12" width="5" height="24" rx="2" fill="#fae2a2" stroke="#c7a554" stroke-width="1.2"/>
    <rect x="29" y="14" width="5" height="22" rx="2" fill="#f0d07f" stroke="#c7a554" stroke-width="1.2" transform="rotate(11 31 25)"/>
  `),
  crispy_fries: svgWrap(`
    <rect x="13" y="8" width="4.5" height="19" rx="1.5" fill="#ffca28" stroke="#d98c00" stroke-width="1"/>
    <rect x="19" y="6" width="4.5" height="21" rx="1.5" fill="#ffd54f" stroke="#d98c00" stroke-width="1"/>
    <rect x="25" y="7" width="4.5" height="20" rx="1.5" fill="#ffb300" stroke="#d98c00" stroke-width="1"/>
    <rect x="30.5" y="9" width="4.5" height="18" rx="1.5" fill="#ffca28" stroke="#d98c00" stroke-width="1"/>
    <path d="M11 21 L37 21 L33 41 L15 41 Z" fill="#e53935" stroke="#a61c1c" stroke-width="1.5"/>
    <path d="M16 26 Q24 31 32 26" fill="none" stroke="#ffd54f" stroke-width="2.5" stroke-linecap="round"/>
  `),
  soda: svgWrap(`
    <path d="M27 5 L25 16" stroke="#ffca28" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 16 L34 16 L31 41 L17 41 Z" fill="#e53935" stroke="#9b1c1c" stroke-width="1.5"/>
    <rect x="12" y="13" width="24" height="4.5" rx="2" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.2"/>
    <path d="M15.5 26 L32.5 26 M16.3 32 L31.7 32" stroke="#ffffff" stroke-width="2.2" opacity="0.9"/>
  `),
  classic_burger: svgWrap(`
    <rect x="9" y="31" width="30" height="7" rx="3.5" fill="#d99342" stroke="#a66924" stroke-width="1.3"/>
    <rect x="8" y="24" width="32" height="7.5" rx="3.5" fill="#6b381e" stroke="#3f1e0e" stroke-width="1.3"/>
    <path d="M9 24 C9 11, 39 11, 39 24 Z" fill="#f0b25c" stroke="#a66924" stroke-width="1.4"/>
    <ellipse cx="19" cy="17" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="26" cy="15.5" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="31" cy="18" rx="1.5" ry="0.9" fill="#fff7dd"/>
  `),
  cheeseburger: svgWrap(`
    <rect x="9" y="32" width="30" height="6.5" rx="3" fill="#d99342" stroke="#a66924" stroke-width="1.3"/>
    <rect x="8" y="25" width="32" height="7" rx="3.5" fill="#6b381e" stroke="#3f1e0e" stroke-width="1.3"/>
    <polygon points="8,25 40,25 36,30 24,27 14,31" fill="#ffd54f" stroke="#e09f00" stroke-width="1"/>
    <path d="M9 24 C9 11, 39 11, 39 24 Z" fill="#f0b25c" stroke="#a66924" stroke-width="1.4"/>
    <ellipse cx="19" cy="17" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="26" cy="15.5" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="31" cy="18" rx="1.5" ry="0.9" fill="#fff7dd"/>
  `),
  deluxe_burger: svgWrap(`
    <rect x="9" y="34" width="30" height="6" rx="3" fill="#d99342" stroke="#a66924" stroke-width="1.2"/>
    <rect x="8" y="28" width="32" height="6.5" rx="3" fill="#6b381e" stroke="#3f1e0e" stroke-width="1.2"/>
    <polygon points="8,28 40,28 35,32 24,29 14,33" fill="#ffd54f"/>
    <rect x="10" y="24" width="28" height="4" rx="2" fill="#e53935"/>
    <path d="M7 24 Q12 20 17 24 Q22 20 27 24 Q32 20 37 24 Q40 22 41 24" fill="none" stroke="#4caf50" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M9 22 C9 9, 39 9, 39 22 Z" fill="#f0b25c" stroke="#a66924" stroke-width="1.4"/>
    <ellipse cx="19" cy="15" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="26" cy="13.5" rx="1.5" ry="0.9" fill="#fff7dd"/><ellipse cx="31" cy="16" rx="1.5" ry="0.9" fill="#fff7dd"/>
  `),
  veggie_burger: svgWrap(`
    <rect x="9" y="33" width="30" height="6" rx="3" fill="#d99342" stroke="#a66924" stroke-width="1.2"/>
    <polygon points="9,29 39,29 34,33 14,33" fill="#ffd54f"/>
    <rect x="10" y="25" width="28" height="4.5" rx="2" fill="#e53935"/>
    <path d="M7 25 Q12 20 18 25 Q24 20 30 25 Q36 20 41 25" fill="none" stroke="#4caf50" stroke-width="4" stroke-linecap="round"/>
    <path d="M9 22 C9 10, 39 10, 39 22 Z" fill="#f0b25c" stroke="#a66924" stroke-width="1.4"/>
  `),

  // === SUSHI BAR ===
  raw_rice: svgWrap(`<circle cx="24" cy="25" r="14" fill="#efe9da" stroke="#cfc4ac" stroke-width="1.5"/><circle cx="19" cy="22" r="2" fill="#fff"/><circle cx="26" cy="20" r="2" fill="#fff"/><circle cx="24" cy="27" r="2" fill="#fff"/>`),
  sushi_rice: svgWrap(`<ellipse cx="24" cy="28" rx="15" ry="9" fill="#ffffff" stroke="#d5dce0" stroke-width="1.5"/><ellipse cx="24" cy="23" rx="12" ry="7" fill="#ffffff"/>`),
  nori: svgWrap(`<rect x="10" y="13" width="28" height="22" rx="3" fill="#1e3a28" stroke="#112418" stroke-width="1.5"/><path d="M14 20 L34 20 M14 28 L34 28" stroke="#2c543b" stroke-width="1.4"/>`),
  raw_salmon: svgWrap(`<path d="M9 29 Q24 12 39 24 L35 34 Q22 36 9 29 Z" fill="#ff7b54" stroke="#d14c2a" stroke-width="1.4"/><path d="M16 25 L21 31 M23 22 L28 30 M30 22 L33 28" stroke="#ffd2c2" stroke-width="1.8"/>`),
  sliced_salmon: svgWrap(`<rect x="9" y="18" width="14" height="12" rx="4" fill="#ff7043" stroke="#c8431e" stroke-width="1.3"/><rect x="24" y="20" width="15" height="12" rx="4" fill="#ff8a65" stroke="#c8431e" stroke-width="1.3"/>`),
  raw_tuna: svgWrap(`<path d="M9 29 Q24 12 39 24 L35 34 Q22 36 9 29 Z" fill="#d81b60" stroke="#880e4f" stroke-width="1.4"/>`),
  sliced_tuna: svgWrap(`<rect x="9" y="18" width="14" height="12" rx="4" fill="#d81b60" stroke="#880e4f" stroke-width="1.3"/><rect x="24" y="20" width="15" height="12" rx="4" fill="#ec407a" stroke="#880e4f" stroke-width="1.3"/>`),
  cucumber: svgWrap(`<rect x="10" y="20" width="28" height="10" rx="5" fill="#43a047" stroke="#256029" stroke-width="1.4"/>`),
  sliced_cucumber: svgWrap(`<circle cx="18" cy="27" r="8" fill="#43a047" stroke="#256029" stroke-width="1.3"/><circle cx="18" cy="27" r="5" fill="#c8e6c9"/><circle cx="30" cy="22" r="8" fill="#43a047" stroke="#256029" stroke-width="1.3"/><circle cx="30" cy="22" r="5" fill="#c8e6c9"/>`),
  avocado: svgWrap(`<ellipse cx="24" cy="25" rx="11" ry="14" fill="#558b2f" stroke="#2e5216" stroke-width="1.4"/><ellipse cx="24" cy="26" rx="8" ry="10.5" fill="#c5e1a5"/><circle cx="24" cy="28" r="4.5" fill="#795548"/>`),
  sliced_avocado: svgWrap(`<path d="M12 29 Q24 14 36 29" fill="none" stroke="#558b2f" stroke-width="7" stroke-linecap="round"/><path d="M14 29 Q24 17 34 29" fill="none" stroke="#c5e1a5" stroke-width="4" stroke-linecap="round"/>`),
  matcha_tea: svgWrap(`<path d="M13 18 L35 18 L33 38 C33 41 15 41 15 38 Z" fill="#2e5942" stroke="#1b3828" stroke-width="1.5"/><ellipse cx="24" cy="18" rx="11" ry="4" fill="#76c86c"/><path d="M20 11 Q21 7 19 5 M27 11 Q28 7 26 5" fill="none" stroke="#a5d6a7" stroke-width="1.8" stroke-linecap="round"/>`),
  salmon_nigiri: svgWrap(`
    <rect x="11" y="25" width="26" height="11" rx="5.5" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.3"/>
    <path d="M9 26 C11 14, 37 14, 39 26 C34 29, 14 29, 9 26 Z" fill="#ff7043" stroke="#c63f17" stroke-width="1.4"/>
    <path d="M17 19 L21 26 M24 18 L28 26 M31 19 L34 25" stroke="#ffd2c2" stroke-width="1.8"/>
  `),
  tuna_nigiri: svgWrap(`
    <rect x="11" y="25" width="26" height="11" rx="5.5" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.3"/>
    <path d="M9 26 C11 14, 37 14, 39 26 C34 29, 14 29, 9 26 Z" fill="#d81b60" stroke="#880e4f" stroke-width="1.4"/>
    <rect x="21" y="18" width="6" height="18" fill="#1e3a28"/>
  `),
  kappa_maki: svgWrap(`
    <circle cx="24" cy="24" r="14" fill="#1e3a28" stroke="#102216" stroke-width="1.5"/>
    <circle cx="24" cy="24" r="10.5" fill="#ffffff"/>
    <circle cx="24" cy="24" r="5" fill="#4caf50"/>
  `),
  california_roll: svgWrap(`
    <circle cx="24" cy="24" r="14" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.4"/>
    <circle cx="24" cy="24" r="10.5" fill="#1e3a28"/>
    <circle cx="24" cy="24" r="8" fill="#a5d6a7"/>
    <circle cx="21" cy="23" r="3" fill="#ff7043"/><circle cx="27" cy="25" r="3" fill="#689f38"/>
  `),
  dragon_roll: svgWrap(`
    <ellipse cx="24" cy="26" rx="16" ry="11" fill="#1e3a28"/>
    <ellipse cx="24" cy="23" rx="15" ry="9" fill="#8bc34a" stroke="#558b2f" stroke-width="1.3"/>
    <ellipse cx="24" cy="21" rx="9" ry="5" fill="#ff7043"/>
    <circle cx="19" cy="21" r="1.4" fill="#fff"/><circle cx="29" cy="21" r="1.4" fill="#fff"/>
  `),

  // === WAFFLE BISTRO ===
  batter: svgWrap(`<path d="M13 18 L35 18 L32 37 L16 37 Z" fill="#e0e7ec" stroke="#90a4ae" stroke-width="1.4"/><ellipse cx="24" cy="18" rx="11" ry="4" fill="#fff2c2"/>`),
  plain_waffle: svgWrap(`<circle cx="24" cy="24" r="15" fill="#e8ab4b" stroke="#b5761c" stroke-width="1.5"/><path d="M13 20 L35 20 M13 28 L35 28 M20 13 L20 35 M28 13 L28 35" stroke="#c78827" stroke-width="2"/>`),
  maple_syrup: svgWrap(`<path d="M18 10 L30 10 L33 38 L15 38 Z" fill="#a64b0a" stroke="#692d04" stroke-width="1.4"/><rect x="20" y="7" width="8" height="4" rx="1" fill="#ffd54f"/>`),
  strawberry: svgWrap(`<path d="M24 38 C13 30 12 16 24 16 C36 16 35 30 24 38 Z" fill="#e53935" stroke="#a61c1c" stroke-width="1.3"/><path d="M18 16 L24 11 L30 16 Z" fill="#43a047"/>`),
  sliced_strawberry: svgWrap(`<circle cx="18" cy="27" r="8" fill="#e53935"/><circle cx="18" cy="27" r="4" fill="#ffcdd2"/><circle cx="30" cy="22" r="8" fill="#ef5350"/><circle cx="30" cy="22" r="4" fill="#ffcdd2"/>`),
  banana: svgWrap(`<path d="M12 32 Q24 38 36 14 Q32 27 12 32 Z" fill="#fdd835" stroke="#c7a500" stroke-width="1.5"/>`),
  sliced_banana: svgWrap(`<circle cx="18" cy="28" r="7.5" fill="#ffee58" stroke="#d4b106" stroke-width="1.3"/><circle cx="30" cy="21" r="7.5" fill="#fff59d" stroke="#d4b106" stroke-width="1.3"/>`),
  choco_sauce: svgWrap(`<path d="M18 12 L30 12 L32 38 L16 38 Z" fill="#4e2c18" stroke="#2d170b" stroke-width="1.4"/><polygon points="21,6 27,6 26,12 22,12" fill="#4e2c18"/>`),
  whipped_cream: svgWrap(`<path d="M12 34 C12 26 36 26 36 34 Z" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.3"/><path d="M16 28 C16 20 32 20 32 28 Z" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.2"/><path d="M20 22 C20 14 28 14 28 22 Z" fill="#ffffff" stroke="#cfd8dc" stroke-width="1.2"/>`),
  caramel_latte: svgWrap(`<path d="M13 17 L33 17 L31 38 L15 38 Z" fill="#fff8f0" stroke="#b08968" stroke-width="1.5"/><path d="M33 21 C39 21 39 32 32 32" fill="none" stroke="#b08968" stroke-width="3"/><ellipse cx="23" cy="17" rx="10" ry="3.5" fill="#b5743e"/><path d="M20 17 Q23 14 26 17" stroke="#fff" stroke-width="1.5" fill="none"/>`),
  maple_waffle: svgWrap(`<circle cx="24" cy="25" r="15" fill="#e8ab4b" stroke="#b5761c" stroke-width="1.5"/><path d="M14 21 L34 21 M14 29 L34 29 M20 14 L20 36 M28 14 L28 36" stroke="#c78827" stroke-width="1.8"/><circle cx="24" cy="24" r="7" fill="#a84e0d" opacity="0.88"/><rect x="20" y="19" width="8" height="6" rx="1.5" fill="#fff176"/>`),
  berry_waffle: svgWrap(`<circle cx="24" cy="25" r="15" fill="#e8ab4b" stroke="#b5761c" stroke-width="1.5"/><circle cx="18" cy="22" r="5" fill="#e53935"/><circle cx="30" cy="24" r="5" fill="#ef5350"/><circle cx="24" cy="21" r="6" fill="#ffffff" stroke="#d7e0e5" stroke-width="1.2"/>`),
  choco_banana_waffle: svgWrap(`<circle cx="24" cy="25" r="15" fill="#e8ab4b" stroke="#b5761c" stroke-width="1.5"/><circle cx="18" cy="23" r="5" fill="#ffee58" stroke="#c7a500" stroke-width="1"/><circle cx="30" cy="25" r="5" fill="#ffee58" stroke="#c7a500" stroke-width="1"/><path d="M13 21 Q24 28 35 20 M15 29 Q24 23 33 30" stroke="#4e2c18" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  royal_waffle: svgWrap(`<circle cx="24" cy="26" r="15" fill="#e8ab4b" stroke="#b5761c" stroke-width="1.5"/><path d="M13 24 Q24 31 35 23" stroke="#4e2c18" stroke-width="3.2" fill="none"/><circle cx="17" cy="23" r="4.8" fill="#e53935"/><circle cx="31" cy="23" r="4.8" fill="#e53935"/><circle cx="24" cy="19" r="6.5" fill="#ffffff" stroke="#d7e0e5" stroke-width="1.2"/><circle cx="24" cy="14" r="3" fill="#e53935"/>`),
  fruit_cup: svgWrap(`<path d="M13 24 L35 24 L32 39 L16 39 Z" fill="#ffffff" stroke="#b0bec5" stroke-width="1.4"/><circle cx="19" cy="21" r="5.5" fill="#e53935"/><circle cx="29" cy="21" r="5.5" fill="#ffee58" stroke="#d4b106" stroke-width="1"/><circle cx="24" cy="18" r="5" fill="#ef5350"/>`),

  // === PIZZERIA ===
  dough: svgWrap(`<circle cx="24" cy="24" r="15" fill="#f7e4c1" stroke="#d4b886" stroke-width="1.5"/>`),
  tomato_sauce: svgWrap(`<circle cx="24" cy="24" r="14" fill="#d32f2f" stroke="#8e1b1b" stroke-width="1.5"/><circle cx="20" cy="21" r="3" fill="#ef5350"/>`),
  mozzarella: svgWrap(`<circle cx="18" cy="25" r="7" fill="#fffdf2" stroke="#e0d6b8" stroke-width="1.2"/><circle cx="29" cy="22" r="7.5" fill="#fffdf2" stroke="#e0d6b8" stroke-width="1.2"/>`),
  pepperoni: svgWrap(`<circle cx="18" cy="27" r="8" fill="#c62828" stroke="#7f1515" stroke-width="1.3"/><circle cx="30" cy="22" r="8" fill="#d32f2f" stroke="#7f1515" stroke-width="1.3"/>`),
  mushroom: svgWrap(`<path d="M11 25 C11 13 37 13 37 25 Z" fill="#a1887f" stroke="#5d4037" stroke-width="1.4"/><rect x="19" y="25" width="10" height="12" rx="3" fill="#efebe9" stroke="#8d6e63" stroke-width="1.3"/>`),
  sliced_mushroom: svgWrap(`<path d="M12 26 C12 16 28 16 28 26 L24 26 L24 33 L16 33 L16 26 Z" fill="#d7ccc8" stroke="#6d4c41" stroke-width="1.3"/><path d="M22 22 C22 14 36 14 36 22 L32 22 L32 28 L26 28 L26 22 Z" fill="#efebe9" stroke="#6d4c41" stroke-width="1.3"/>`),
  bell_pepper: svgWrap(`<rect x="13" y="16" width="22" height="21" rx="8" fill="#43a047" stroke="#256029" stroke-width="1.5"/><path d="M24 11 L24 16" stroke="#2e7d32" stroke-width="3" stroke-linecap="round"/>`),
  sliced_pepper: svgWrap(`<circle cx="19" cy="26" r="7.5" fill="none" stroke="#43a047" stroke-width="3.5"/><circle cx="29" cy="22" r="7.5" fill="none" stroke="#2e7d32" stroke-width="3.5"/>`),
  italian_soda: svgWrap(`<path d="M28 5 L25 16" stroke="#ffffff" stroke-width="2.5"/><path d="M14 16 L34 16 L31 40 L17 40 Z" fill="#ff7043" stroke="#bf360c" stroke-width="1.5"/><circle cx="22" cy="26" r="2" fill="#ffe0b2"/><circle cx="27" cy="31" r="1.7" fill="#ffe0b2"/>`),
  garlic_bread: svgWrap(`<ellipse cx="24" cy="25" rx="16" ry="10" fill="#e6b049" stroke="#a67217" stroke-width="1.5"/><ellipse cx="24" cy="24" rx="12" ry="6.5" fill="#fff176"/><circle cx="20" cy="24" r="1.4" fill="#43a047"/><circle cx="27" cy="23" r="1.4" fill="#43a047"/>`),
  margherita_pizza: svgWrap(`<circle cx="24" cy="24" r="16" fill="#d9933c" stroke="#9e6218" stroke-width="1.5"/><circle cx="24" cy="24" r="12.5" fill="#e53935"/><circle cx="24" cy="24" r="11" fill="#ffd54f"/><circle cx="19" cy="20" r="2.8" fill="#ffffff"/><circle cx="29" cy="27" r="2.8" fill="#ffffff"/><ellipse cx="24" cy="24" rx="3" ry="1.6" fill="#43a047"/>`),
  pepperoni_pizza: svgWrap(`<circle cx="24" cy="24" r="16" fill="#d9933c" stroke="#9e6218" stroke-width="1.5"/><circle cx="24" cy="24" r="12" fill="#ffd54f"/><circle cx="19" cy="19" r="3" fill="#c62828"/><circle cx="29" cy="20" r="3" fill="#c62828"/><circle cx="21" cy="29" r="3" fill="#c62828"/><circle cx="29" cy="28" r="3" fill="#c62828"/>`),
  veggie_pizza: svgWrap(`<circle cx="24" cy="24" r="16" fill="#d9933c" stroke="#9e6218" stroke-width="1.5"/><circle cx="24" cy="24" r="12" fill="#ffd54f"/><circle cx="19" cy="20" r="3" fill="none" stroke="#43a047" stroke-width="2"/><circle cx="29" cy="27" r="3" fill="none" stroke="#43a047" stroke-width="2"/><circle cx="28" cy="19" r="2.6" fill="#8d6e63"/><circle cx="20" cy="28" r="2.6" fill="#8d6e63"/>`),
  supreme_pizza: svgWrap(`<circle cx="24" cy="24" r="16" fill="#d9933c" stroke="#9e6218" stroke-width="1.5"/><circle cx="24" cy="24" r="12" fill="#ffd54f"/><circle cx="18" cy="20" r="2.8" fill="#c62828"/><circle cx="29" cy="21" r="2.8" fill="#c62828"/><circle cx="23" cy="29" r="2.8" fill="#c62828"/><circle cx="24" cy="21" r="2.4" fill="#8d6e63"/><circle cx="29" cy="28" r="2.4" fill="#43a047"/>`),

  // === TACO CANTINA ===
  tortilla: svgWrap(`
    <circle cx="24" cy="24" r="15" fill="#f5d57a" stroke="#c99c3c" stroke-width="1.5"/>
    <circle cx="18" cy="20" r="1.7" fill="#d4a648" opacity="0.65"/>
    <circle cx="29" cy="26" r="2.1" fill="#d4a648" opacity="0.65"/>
    <circle cx="22" cy="31" r="1.5" fill="#d4a648" opacity="0.65"/>
  `),
  raw_carnitas: svgWrap(`
    <ellipse cx="18" cy="27" rx="8" ry="6" fill="#d96b6b" stroke="#9e3d3d" stroke-width="1.3"/>
    <ellipse cx="29" cy="23" rx="9" ry="6.5" fill="#e57c7c" stroke="#9e3d3d" stroke-width="1.3"/>
    <ellipse cx="24" cy="30" rx="7" ry="5" fill="#cf5d5d" stroke="#9e3d3d" stroke-width="1.2"/>
  `),
  cooked_carnitas: svgWrap(`
    <ellipse cx="18" cy="27" rx="8" ry="6" fill="#85421f" stroke="#4d220c" stroke-width="1.3"/>
    <ellipse cx="29" cy="23" rx="9" ry="6.5" fill="#9c5228" stroke="#4d220c" stroke-width="1.3"/>
    <ellipse cx="24" cy="30" rx="7.5" ry="5" fill="#703516" stroke="#4d220c" stroke-width="1.2"/>
  `),
  raw_chips: svgWrap(`
    <polygon points="10,33 19,14 28,33" fill="#f6e09e" stroke="#c7a552" stroke-width="1.3"/>
    <polygon points="21,35 31,15 39,34" fill="#fae8b4" stroke="#c7a552" stroke-width="1.3"/>
  `),
  crispy_chips: svgWrap(`
    <path d="M10 25 L38 25 L34 39 L14 39 Z" fill="#d84315" stroke="#8d2407" stroke-width="1.4"/>
    <polygon points="11,26 18,10 25,26" fill="#ffca28" stroke="#c78a00" stroke-width="1.2"/>
    <polygon points="19,26 26,9 34,26" fill="#ffd54f" stroke="#c78a00" stroke-width="1.2"/>
    <polygon points="26,26 33,12 39,26" fill="#ffb300" stroke="#c78a00" stroke-width="1.2"/>
  `),
  salsa_tomato: svgWrap(`
    <circle cx="21" cy="27" r="10.5" fill="#e53935" stroke="#9b1c1c" stroke-width="1.4"/>
    <path d="M27 16 Q37 18 36 30 Q30 27 27 16 Z" fill="#43a047" stroke="#256029" stroke-width="1.3"/>
    <circle cx="17" cy="24" r="2.2" fill="#ff8a80" opacity="0.6"/>
  `),
  fresh_salsa: svgWrap(`
    <path d="M10 25 L38 25 C37 36 31 40 24 40 C17 40 11 36 10 25 Z" fill="#3e2723" stroke="#1b100e" stroke-width="1.4"/>
    <ellipse cx="24" cy="25" rx="13" ry="5.5" fill="#d32f2f"/>
    <circle cx="19" cy="24" r="2.2" fill="#ff7043"/><circle cx="27" cy="25" r="2" fill="#66bb6a"/><circle cx="24" cy="22" r="1.8" fill="#fff59d"/>
  `),
  agua_fresca: svgWrap(`
    <path d="M29 5 L25 16" stroke="#ff7043" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M14 15 L34 15 L31 41 L17 41 Z" fill="#8bc34a" stroke="#558b2f" stroke-width="1.5"/>
    <ellipse cx="24" cy="15" rx="10" ry="3" fill="#c5e1a5"/>
    <circle cx="33" cy="15" r="5" fill="#689f38" stroke="#33691e" stroke-width="1.2"/>
    <circle cx="33" cy="15" r="3" fill="#dce775"/>
  `),
  street_taco: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <circle cx="17" cy="21" r="3" fill="#66bb6a"/><circle cx="30" cy="21" r="3" fill="#66bb6a"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
    <circle cx="17" cy="30" r="1.3" fill="#c99326"/><circle cx="28" cy="28" r="1.5" fill="#c99326"/>
  `),
  cheesy_taco: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <path d="M12 22 L19 16 L24 22 L30 16 L36 23" fill="none" stroke="#ffd54f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  taco_salsa: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <circle cx="18" cy="19" r="3.5" fill="#e53935"/><circle cx="25" cy="17" r="3.8" fill="#d32f2f"/><circle cx="31" cy="20" r="3.2" fill="#e53935"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  taco_guac: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <circle cx="18" cy="19" r="4" fill="#8bc34a"/><circle cx="25" cy="17" r="4.2" fill="#9ccc65"/><circle cx="31" cy="20" r="3.6" fill="#7cb342"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  cheesy_taco_salsa: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <circle cx="18" cy="19" r="3.5" fill="#e53935"/><circle cx="29" cy="19" r="3.5" fill="#e53935"/>
    <path d="M13 21 L24 15 L35 21" fill="none" stroke="#ffd54f" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  cheesy_taco_guac: svgWrap(`
    <path d="M8 31 C8 14, 40 14, 40 31 Z" fill="#85421f"/>
    <circle cx="18" cy="19" r="3.8" fill="#8bc34a"/><circle cx="29" cy="19" r="3.8" fill="#8bc34a"/>
    <path d="M13 21 L24 15 L35 21" fill="none" stroke="#ffd54f" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  fiesta_taco: svgWrap(`
    <path d="M8 31 C8 13, 40 13, 40 31 Z" fill="#85421f"/>
    <circle cx="16" cy="20" r="4" fill="#8bc34a"/><circle cx="24" cy="17" r="4.2" fill="#e53935"/><circle cx="32" cy="20" r="4" fill="#9ccc65"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  supreme_taco: svgWrap(`
    <path d="M8 31 C8 12, 40 12, 40 31 Z" fill="#85421f"/>
    <circle cx="15" cy="20" r="4" fill="#8bc34a"/><circle cx="24" cy="16" r="4.2" fill="#e53935"/><circle cx="33" cy="20" r="4" fill="#8bc34a"/>
    <path d="M13 22 L20 15 L25 21 L30 15 L36 22" fill="none" stroke="#ffd54f" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M7 33 C9 19, 39 19, 41 33 C34 38, 14 38, 7 33 Z" fill="#f5c95d" stroke="#bd881c" stroke-width="1.5"/>
  `),
  guac_chips: svgWrap(`
    <polygon points="8,31 16,13 24,31" fill="#ffca28" stroke="#c78a00" stroke-width="1.2"/>
    <polygon points="24,31 32,13 40,31" fill="#ffd54f" stroke="#c78a00" stroke-width="1.2"/>
    <path d="M13 26 L35 26 C34 37 29 40 24 40 C19 40 14 37 13 26 Z" fill="#3e2723" stroke="#1b100e" stroke-width="1.3"/>
    <ellipse cx="24" cy="26" rx="10.5" ry="5" fill="#8bc34a"/>
    <circle cx="21" cy="25" r="1.8" fill="#e53935"/><circle cx="27" cy="26" r="1.6" fill="#dce775"/>
  `),

  // === SPECIAL ===
  burnt: svgWrap(`
    <ellipse cx="24" cy="28" rx="14" ry="9" fill="#262222" stroke="#111" stroke-width="1.5"/>
    <path d="M18 16 Q16 11 20 8 M26 15 Q28 10 25 7 M31 18 Q33 13 30 10" fill="none" stroke="#757575" stroke-width="2" stroke-linecap="round"/>
  `),
  extinguisher: svgWrap(`
    <rect x="17" y="16" width="14" height="23" rx="5" fill="#e53935" stroke="#8e1b1b" stroke-width="1.5"/>
    <rect x="21" y="10" width="6" height="6" fill="#455a64"/>
    <path d="M27 12 L35 16 L35 23" fill="none" stroke="#37474f" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="20" y="22" width="8" height="7" rx="1" fill="#ffffff"/>
  `),
};

export function getFoodIconSvg(itemId) {
  if (!itemId) return '';
  if (CUSTOM_SVGS[itemId]) return CUSTOM_SVGS[itemId];
  // Raw pizza variants inherit pizza shapes with pale raw crust tint
  if (itemId.startsWith('raw_') && itemId.includes('pizza')) {
    return svgWrap(`<circle cx="24" cy="24" r="15" fill="#f5e1be" stroke="#c9ae7e" stroke-width="1.5"/><circle cx="24" cy="24" r="11" fill="#e57373"/><circle cx="24" cy="24" r="8" fill="#fff8dc"/>`);
  }
  const info = ITEMS[itemId];
  const color = info?.color || '#ffb74d';
  const label = (info?.short || itemId).slice(0, 4);
  return svgWrap(`
    <circle cx="24" cy="24" r="15" fill="${color}" stroke="rgba(0,0,0,0.25)" stroke-width="1.8"/>
    <text x="24" y="28" text-anchor="middle" font-size="10" font-weight="800" fill="#ffffff" font-family="system-ui,sans-serif">${label}</text>
  `);
}

export function getItemName(itemId) {
  return ITEMS[itemId]?.name || itemId || '';
}

export function getItemShort(itemId) {
  return ITEMS[itemId]?.short || itemId || '';
}
