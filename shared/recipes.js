// Complete item registry, transformations (chop/cook/bake/drink), and smart combination graph
// for all 4 Chef Showdown restaurants: Burger Diner, Sushi Bar, Waffle Bistro, and Brick Oven Pizzeria.

export const ITEMS = {
  // === SPECIAL ===
  burnt:             { id: 'burnt', name: 'Burnt Food', short: 'Burnt', color: '#2b2626', burnt: true },
  extinguisher:      { id: 'extinguisher', name: 'Fire Extinguisher', short: 'Extinguisher', color: '#e53935', tool: true },

  // === BURGER DINER ===
  bun:               { id: 'bun', name: 'Burger Bun', short: 'Bun', color: '#e8a856' },
  raw_patty:         { id: 'raw_patty', name: 'Raw Patty', short: 'Raw Patty', color: '#d95f69' },
  cooked_patty:      { id: 'cooked_patty', name: 'Cooked Patty', short: 'Patty', color: '#6b3b23' },
  cheese:            { id: 'cheese', name: 'Cheese Slice', short: 'Cheese', color: '#ffca28' },
  lettuce:           { id: 'lettuce', name: 'Whole Lettuce', short: 'Lettuce', color: '#66bb6a' },
  chopped_lettuce:   { id: 'chopped_lettuce', name: 'Chopped Lettuce', short: 'Chop. Lettuce', color: '#43a047' },
  tomato:            { id: 'tomato', name: 'Whole Tomato', short: 'Tomato', color: '#ef5350' },
  chopped_tomato:    { id: 'chopped_tomato', name: 'Sliced Tomato', short: 'Slic. Tomato', color: '#e53935' },
  raw_fries:         { id: 'raw_fries', name: 'Cut Potatoes', short: 'Raw Fries', color: '#f3d58d' },
  crispy_fries:      { id: 'crispy_fries', name: 'Crispy Fries', short: 'Fries', color: '#ffb300', servable: true, points: 85 },
  soda:              { id: 'soda', name: 'Fizzy Soda', short: 'Soda', color: '#e53935', servable: true, points: 65 },
  // Assembled burgers (progressive build states!)
  classic_burger:    { id: 'classic_burger', name: 'Classic Burger', short: 'Burger', color: '#c47b35', servable: true, points: 115 },
  cheeseburger:      { id: 'cheeseburger', name: 'Cheeseburger', short: 'Chz Burger', color: '#f5a623', servable: true, points: 150 },
  burger_lettuce:    { id: 'burger_lettuce', name: 'Burger + Lettuce', short: 'Burg+Let', color: '#7cb342' },
  burger_tomato:     { id: 'burger_tomato', name: 'Burger + Tomato', short: 'Burg+Tom', color: '#d85a3a' },
  cheese_lettuce_burger: { id: 'cheese_lettuce_burger', name: 'Cheese+Lettuce Burger', short: 'Chz+Let', color: '#9ccc65' },
  cheese_tomato_burger:  { id: 'cheese_tomato_burger', name: 'Cheese+Tomato Burger', short: 'Chz+Tom', color: '#ef6c00' },
  deluxe_burger:     { id: 'deluxe_burger', name: 'Deluxe Burger', short: 'Deluxe', color: '#e65100', servable: true, points: 220 },
  bun_cheese:        { id: 'bun_cheese', name: 'Bun + Cheese', short: 'Bun+Chz', color: '#f6c343' },
  bun_lettuce:       { id: 'bun_lettuce', name: 'Bun + Lettuce', short: 'Bun+Let', color: '#81c784' },
  bun_tomato:        { id: 'bun_tomato', name: 'Bun + Tomato', short: 'Bun+Tom', color: '#e57373' },
  bun_veggie:        { id: 'bun_veggie', name: 'Bun + Veggies', short: 'Bun+Veg', color: '#66bb6a' },
  veggie_burger:     { id: 'veggie_burger', name: 'Veggie Burger', short: 'Veggie', color: '#4caf50', servable: true, points: 155 },

  // === SUSHI BAR ===
  raw_rice:          { id: 'raw_rice', name: 'Raw Rice', short: 'Raw Rice', color: '#ebe6d8' },
  sushi_rice:        { id: 'sushi_rice', name: 'Sushi Rice', short: 'Rice', color: '#ffffff' },
  nori:              { id: 'nori', name: 'Nori Sheet', short: 'Nori', color: '#243d2c' },
  raw_salmon:        { id: 'raw_salmon', name: 'Whole Salmon', short: 'Salmon', color: '#ff8a65' },
  sliced_salmon:     { id: 'sliced_salmon', name: 'Sliced Salmon', short: 'Slic. Salmon', color: '#ff7043' },
  raw_tuna:          { id: 'raw_tuna', name: 'Whole Tuna', short: 'Tuna', color: '#d81b60' },
  sliced_tuna:       { id: 'sliced_tuna', name: 'Sliced Tuna', short: 'Slic. Tuna', color: '#c2185b' },
  cucumber:          { id: 'cucumber', name: 'Cucumber', short: 'Cucumber', color: '#558b2f' },
  sliced_cucumber:   { id: 'sliced_cucumber', name: 'Sliced Cucumber', short: 'Slic. Cuke', color: '#7cb342' },
  avocado:           { id: 'avocado', name: 'Avocado', short: 'Avocado', color: '#689f38' },
  sliced_avocado:    { id: 'sliced_avocado', name: 'Sliced Avocado', short: 'Slic. Avo', color: '#9ccc65' },
  matcha_tea:        { id: 'matcha_tea', name: 'Matcha Tea', short: 'Matcha', color: '#66bb6a', servable: true, points: 70 },
  // Sushi assemblies
  nori_rice:         { id: 'nori_rice', name: 'Nori + Rice', short: 'Nori+Rice', color: '#33523d' },
  nori_rice_avo:     { id: 'nori_rice_avo', name: 'Avocado Roll Base', short: 'Roll+Avo', color: '#8bc34a' },
  nori_rice_salmon:  { id: 'nori_rice_salmon', name: 'Salmon Roll Base', short: 'Roll+Sal', color: '#ff7043' },
  salmon_nigiri:     { id: 'salmon_nigiri', name: 'Salmon Nigiri', short: 'Sal. Nigiri', color: '#ff7043', servable: true, points: 125 },
  tuna_nigiri:       { id: 'tuna_nigiri', name: 'Tuna Nigiri', short: 'Tuna Nigiri', color: '#c2185b', servable: true, points: 125 },
  kappa_maki:        { id: 'kappa_maki', name: 'Kappa Maki', short: 'Kappa Maki', color: '#43a047', servable: true, points: 155 },
  california_roll:   { id: 'california_roll', name: 'Avocado Maki', short: 'Avo Maki', color: '#7cb342', servable: true, points: 195 },
  dragon_roll:       { id: 'dragon_roll', name: 'Dragon Roll', short: 'Dragon Roll', color: '#f4511e', servable: true, points: 225 },

  // === WAFFLE BISTRO ===
  batter:            { id: 'batter', name: 'Waffle Batter', short: 'Batter', color: '#fff3cd' },
  plain_waffle:      { id: 'plain_waffle', name: 'Golden Waffle', short: 'Waffle', color: '#e5a94c' },
  maple_syrup:       { id: 'maple_syrup', name: 'Maple Syrup', short: 'Maple', color: '#a85212' },
  strawberry:        { id: 'strawberry', name: 'Strawberry', short: 'Berry', color: '#e53935' },
  sliced_strawberry: { id: 'sliced_strawberry', name: 'Sliced Berries', short: 'Slic. Berry', color: '#f44336' },
  banana:            { id: 'banana', name: 'Banana', short: 'Banana', color: '#fdd835' },
  sliced_banana:     { id: 'sliced_banana', name: 'Sliced Banana', short: 'Slic. Banana', color: '#ffee58' },
  choco_sauce:       { id: 'choco_sauce', name: 'Chocolate Sauce', short: 'Choco', color: '#4e2c18' },
  whipped_cream:     { id: 'whipped_cream', name: 'Whipped Cream', short: 'Cream', color: '#fffdf9' },
  caramel_latte:     { id: 'caramel_latte', name: 'Caramel Latte', short: 'Latte', color: '#b5743e', servable: true, points: 75 },
  // Waffle assemblies
  maple_waffle:      { id: 'maple_waffle', name: 'Maple Waffle', short: 'Maple Waf', color: '#c97a26', servable: true, points: 115 },
  waffle_berry:      { id: 'waffle_berry', name: 'Waffle + Berry', short: 'Waf+Berry', color: '#ef5350' },
  waffle_cream:      { id: 'waffle_cream', name: 'Waffle + Cream', short: 'Waf+Cream', color: '#ffe0b2' },
  waffle_banana:     { id: 'waffle_banana', name: 'Waffle + Banana', short: 'Waf+Ban', color: '#ffca28' },
  waffle_choco:      { id: 'waffle_choco', name: 'Waffle + Choco', short: 'Waf+Choco', color: '#6d4c41' },
  waffle_berry_choco:{ id: 'waffle_berry_choco', name: 'Berry Choco Base', short: 'Waf+B+C', color: '#8d3b2c' },
  berry_waffle:      { id: 'berry_waffle', name: 'Berry Cream Waffle', short: 'Berry Waf', color: '#ec407a', servable: true, points: 180 },
  choco_banana_waffle:{ id: 'choco_banana_waffle', name: 'Choco Banana Waffle', short: 'Choco-Ban', color: '#6d4c41', servable: true, points: 180 },
  royal_waffle:      { id: 'royal_waffle', name: 'Royal Sundae Waffle', short: 'Royal Waf', color: '#ab47bc', servable: true, points: 235 },
  fruit_cup:         { id: 'fruit_cup', name: 'Fresh Fruit Cup', short: 'Fruit Cup', color: '#ff7043', servable: true, points: 115 },

  // === BRICK OVEN PIZZERIA ===
  dough:             { id: 'dough', name: 'Pizza Dough', short: 'Dough', color: '#f5e1be' },
  tomato_sauce:      { id: 'tomato_sauce', name: 'Tomato Sauce', short: 'Sauce', color: '#d32f2f' },
  mozzarella:        { id: 'mozzarella', name: 'Mozzarella', short: 'Mozz', color: '#fff8dc' },
  pepperoni:         { id: 'pepperoni', name: 'Pepperoni', short: 'Pepp', color: '#b71c1c' },
  mushroom:          { id: 'mushroom', name: 'Mushroom', short: 'Shroom', color: '#a1887f' },
  sliced_mushroom:   { id: 'sliced_mushroom', name: 'Sliced Shrooms', short: 'Slic. Shroom', color: '#8d6e63' },
  bell_pepper:       { id: 'bell_pepper', name: 'Bell Pepper', short: 'Pepper', color: '#43a047' },
  sliced_pepper:     { id: 'sliced_pepper', name: 'Sliced Pepper', short: 'Slic. Pepper', color: '#2e7d32' },
  italian_soda:      { id: 'italian_soda', name: 'Italian Soda', short: 'Ital. Soda', color: '#ff7043', servable: true, points: 70 },
  // Raw pizza assemblies (bake in Brick Oven!)
  dough_sauce:       { id: 'dough_sauce', name: 'Sauced Dough', short: 'Dough+Sce', color: '#e57373' },
  raw_garlic_bread:  { id: 'raw_garlic_bread', name: 'Raw Garlic Bread', short: 'Raw Garlic', color: '#f3d89b' },
  raw_margherita:    { id: 'raw_margherita', name: 'Raw Margherita', short: 'Raw Marg', color: '#f4c77b' },
  raw_pepperoni:     { id: 'raw_pepperoni', name: 'Raw Pepp. Pizza', short: 'Raw Pepp', color: '#d85745' },
  raw_mush_pizza:    { id: 'raw_mush_pizza', name: 'Raw Shroom Pizza', short: 'Raw Shrm', color: '#b88b6d' },
  raw_veggie_pizza:  { id: 'raw_veggie_pizza', name: 'Raw Veggie Pizza', short: 'Raw Veg', color: '#7cb342' },
  raw_supreme_pizza: { id: 'raw_supreme_pizza', name: 'Raw Supreme', short: 'Raw Supr', color: '#c64b3b' },
  // Baked pizzas (servable!)
  garlic_bread:      { id: 'garlic_bread', name: 'Cheesy Garlic Bread', short: 'Garlic Brd', color: '#e6b24c', servable: true, points: 115 },
  margherita_pizza:  { id: 'margherita_pizza', name: 'Margherita Pizza', short: 'Margherita', color: '#e89635', servable: true, points: 145 },
  pepperoni_pizza:   { id: 'pepperoni_pizza', name: 'Pepperoni Pizza', short: 'Pepperoni', color: '#c63d2f', servable: true, points: 185 },
  veggie_pizza:      { id: 'veggie_pizza', name: 'Garden Veggie Pizza', short: 'Veggie Piz', color: '#558b2f', servable: true, points: 215 },
  supreme_pizza:     { id: 'supreme_pizza', name: 'Supreme Pizza', short: 'Supreme', color: '#bf360c', servable: true, points: 235 },

  // === TACO CANTINA ===
  tortilla:          { id: 'tortilla', name: 'Corn Tortilla', short: 'Tortilla', color: '#f3d078' },
  raw_carnitas:      { id: 'raw_carnitas', name: 'Raw Carnitas', short: 'Raw Meat', color: '#d46a6a' },
  cooked_carnitas:   { id: 'cooked_carnitas', name: 'Sizzled Carnitas', short: 'Carnitas', color: '#8d4925' },
  raw_chips:         { id: 'raw_chips', name: 'Tortilla Strips', short: 'Raw Chips', color: '#f6df9b' },
  crispy_chips:      { id: 'crispy_chips', name: 'Tortilla Chips', short: 'Chips', color: '#f5b82e', servable: true, points: 85 },
  salsa_tomato:      { id: 'salsa_tomato', name: 'Chili Tomato', short: 'Chili Tom', color: '#e53935' },
  fresh_salsa:       { id: 'fresh_salsa', name: 'Fresh Salsa', short: 'Salsa', color: '#d32f2f' },
  agua_fresca:       { id: 'agua_fresca', name: 'Lime Agua Fresca', short: 'Agua Frsc', color: '#7cb342', servable: true, points: 70 },
  // Taco assemblies
  street_taco:       { id: 'street_taco', name: 'Street Taco', short: 'Street Taco', color: '#d98c35', servable: true, points: 115 },
  cheesy_taco:       { id: 'cheesy_taco', name: 'Cheesy Taco', short: 'Chz Taco', color: '#f5a623', servable: true, points: 150 },
  taco_salsa:        { id: 'taco_salsa', name: 'Taco + Salsa', short: 'Taco+Salsa', color: '#e05336' },
  taco_guac:         { id: 'taco_guac', name: 'Taco + Guac', short: 'Taco+Guac', color: '#7cb342' },
  cheesy_taco_salsa: { id: 'cheesy_taco_salsa', name: 'Cheesy Salsa Taco', short: 'Chz+Salsa', color: '#eb6b2b' },
  cheesy_taco_guac:  { id: 'cheesy_taco_guac', name: 'Cheesy Guac Taco', short: 'Chz+Guac', color: '#9ccc65' },
  fiesta_taco:       { id: 'fiesta_taco', name: 'Fiesta Taco', short: 'Fiesta Taco', color: '#558b2f', servable: true, points: 205 },
  supreme_taco:      { id: 'supreme_taco', name: 'Supreme Taco', short: 'Supr Taco', color: '#c62828', servable: true, points: 240 },
  guac_chips:        { id: 'guac_chips', name: 'Chips & Guac', short: 'Chips+Guac', color: '#8bc34a', servable: true, points: 140 },
};

// Chopping transformations (input -> { output, time })
export const CHOP_RECIPES = {
  lettuce:      { output: 'chopped_lettuce', time: 1.55 },
  tomato:       { output: 'chopped_tomato', time: 1.55 },
  raw_salmon:   { output: 'sliced_salmon', time: 1.75 },
  raw_tuna:     { output: 'sliced_tuna', time: 1.75 },
  cucumber:     { output: 'sliced_cucumber', time: 1.4 },
  avocado:      { output: 'sliced_avocado', time: 1.45 },
  strawberry:   { output: 'sliced_strawberry', time: 1.45 },
  banana:       { output: 'sliced_banana', time: 1.4 },
  mushroom:     { output: 'sliced_mushroom', time: 1.45 },
  bell_pepper:  { output: 'sliced_pepper', time: 1.45 },
  salsa_tomato: { output: 'fresh_salsa', time: 1.45 },
};

// Appliance cooking rules keyed by station type -> input item -> { output, cookTime, burnTime, fireTime }
export const APPLIANCE_RECIPES = {
  grill: {
    raw_patty:    { output: 'cooked_patty', cookTime: 3.8, burnTime: 6.2, fireTime: 10.5 },
    raw_carnitas: { output: 'cooked_carnitas', cookTime: 3.7, burnTime: 6.0, fireTime: 10.2 },
  },
  fryer: {
    raw_fries: { output: 'crispy_fries', cookTime: 3.6, burnTime: 5.8, fireTime: 9.8 },
    raw_chips: { output: 'crispy_chips', cookTime: 3.4, burnTime: 5.8, fireTime: 9.8 },
  },
  rice_cooker: {
    raw_rice: { output: 'sushi_rice', cookTime: 3.4, burnTime: 7.5, fireTime: 12.5 },
  },
  waffle_iron: {
    batter: { output: 'plain_waffle', cookTime: 3.7, burnTime: 5.8, fireTime: 9.8 },
  },
  pizza_oven: {
    raw_garlic_bread:  { output: 'garlic_bread', cookTime: 3.4, burnTime: 6.0, fireTime: 10.2 },
    raw_margherita:    { output: 'margherita_pizza', cookTime: 4.1, burnTime: 6.2, fireTime: 10.5 },
    raw_pepperoni:     { output: 'pepperoni_pizza', cookTime: 4.3, burnTime: 6.2, fireTime: 10.5 },
    raw_veggie_pizza:  { output: 'veggie_pizza', cookTime: 4.4, burnTime: 6.2, fireTime: 10.5 },
    raw_supreme_pizza: { output: 'supreme_pizza', cookTime: 4.5, burnTime: 6.2, fireTime: 10.5 },
  },
};

// Drink dispenser definitions (station type -> { output, brewTime })
export const DRINK_STATIONS = {
  soda_machine:     { output: 'soda', brewTime: 2.3 },
  tea_brewer:       { output: 'matcha_tea', brewTime: 2.4 },
  espresso_machine: { output: 'caramel_latte', brewTime: 2.5 },
  italian_soda_tap: { output: 'italian_soda', brewTime: 2.2 },
  agua_fresca_tap:  { output: 'agua_fresca', brewTime: 2.2 },
};

// Symmetric pairwise item combinations (order-independent!)
const COMBO_PAIRS = [
  // === BURGER DINER ===
  ['bun', 'cooked_patty', 'classic_burger'],
  ['classic_burger', 'cheese', 'cheeseburger'],
  ['classic_burger', 'chopped_lettuce', 'burger_lettuce'],
  ['classic_burger', 'chopped_tomato', 'burger_tomato'],
  ['cheeseburger', 'chopped_lettuce', 'cheese_lettuce_burger'],
  ['cheeseburger', 'chopped_tomato', 'cheese_tomato_burger'],
  ['burger_lettuce', 'cheese', 'cheese_lettuce_burger'],
  ['burger_tomato', 'cheese', 'cheese_tomato_burger'],
  ['cheese_lettuce_burger', 'chopped_tomato', 'deluxe_burger'],
  ['cheese_tomato_burger', 'chopped_lettuce', 'deluxe_burger'],
  // Also allow bun + cheese first, or veggie burger build paths!
  ['bun', 'cheese', 'bun_cheese'],
  ['bun_cheese', 'cooked_patty', 'cheeseburger'],
  ['bun', 'chopped_lettuce', 'bun_lettuce'],
  ['bun', 'chopped_tomato', 'bun_tomato'],
  ['bun_lettuce', 'cooked_patty', 'burger_lettuce'],
  ['bun_tomato', 'cooked_patty', 'burger_tomato'],
  ['bun_lettuce', 'chopped_tomato', 'bun_veggie'],
  ['bun_tomato', 'chopped_lettuce', 'bun_veggie'],
  ['bun_veggie', 'cheese', 'veggie_burger'],
  ['bun_veggie', 'cooked_patty', 'burger_lettuce'], // merges into deluxe if cheese added next
  ['veggie_burger', 'cooked_patty', 'deluxe_burger'],
  ['bun_cheese', 'chopped_lettuce', 'bun_veggie'], // forgiving shortcut!
  ['bun_cheese', 'chopped_tomato', 'bun_veggie'],

  // === SUSHI BAR ===
  ['sushi_rice', 'sliced_salmon', 'salmon_nigiri'],
  ['sushi_rice', 'sliced_tuna', 'tuna_nigiri'],
  ['nori', 'sushi_rice', 'nori_rice'],
  ['nori_rice', 'sliced_cucumber', 'kappa_maki'],
  ['nori_rice', 'sliced_avocado', 'nori_rice_avo'],
  ['nori_rice', 'sliced_salmon', 'nori_rice_salmon'],
  ['kappa_maki', 'sliced_avocado', 'california_roll'],
  ['nori_rice_avo', 'sliced_cucumber', 'california_roll'],
  ['nori_rice_avo', 'sliced_salmon', 'dragon_roll'],
  ['nori_rice_salmon', 'sliced_avocado', 'dragon_roll'],
  ['salmon_nigiri', 'nori', 'nori_rice_salmon'],

  // === WAFFLE BISTRO ===
  ['plain_waffle', 'maple_syrup', 'maple_waffle'],
  ['plain_waffle', 'sliced_strawberry', 'waffle_berry'],
  ['plain_waffle', 'whipped_cream', 'waffle_cream'],
  ['plain_waffle', 'sliced_banana', 'waffle_banana'],
  ['plain_waffle', 'choco_sauce', 'waffle_choco'],
  ['waffle_berry', 'whipped_cream', 'berry_waffle'],
  ['waffle_cream', 'sliced_strawberry', 'berry_waffle'],
  ['waffle_banana', 'choco_sauce', 'choco_banana_waffle'],
  ['waffle_choco', 'sliced_banana', 'choco_banana_waffle'],
  ['waffle_berry', 'choco_sauce', 'waffle_berry_choco'],
  ['waffle_choco', 'sliced_strawberry', 'waffle_berry_choco'],
  ['waffle_berry_choco', 'whipped_cream', 'royal_waffle'],
  ['berry_waffle', 'choco_sauce', 'royal_waffle'],
  ['waffle_cream', 'choco_sauce', 'waffle_berry_choco'], // forgiving path if berries added next
  ['sliced_strawberry', 'sliced_banana', 'fruit_cup'],

  // === BRICK OVEN PIZZERIA ===
  ['dough', 'tomato_sauce', 'dough_sauce'],
  ['dough', 'mozzarella', 'raw_garlic_bread'],
  ['dough_sauce', 'mozzarella', 'raw_margherita'],
  ['raw_garlic_bread', 'tomato_sauce', 'raw_margherita'],
  ['raw_margherita', 'pepperoni', 'raw_pepperoni'],
  ['raw_margherita', 'sliced_mushroom', 'raw_mush_pizza'],
  ['raw_mush_pizza', 'sliced_pepper', 'raw_veggie_pizza'],
  ['raw_mush_pizza', 'pepperoni', 'raw_supreme_pizza'],
  ['raw_pepperoni', 'sliced_mushroom', 'raw_supreme_pizza'],

  // === TACO CANTINA ===
  ['tortilla', 'cooked_carnitas', 'street_taco'],
  ['street_taco', 'cheese', 'cheesy_taco'],
  ['street_taco', 'fresh_salsa', 'taco_salsa'],
  ['street_taco', 'sliced_avocado', 'taco_guac'],
  ['cheesy_taco', 'fresh_salsa', 'cheesy_taco_salsa'],
  ['cheesy_taco', 'sliced_avocado', 'cheesy_taco_guac'],
  ['taco_salsa', 'cheese', 'cheesy_taco_salsa'],
  ['taco_guac', 'cheese', 'cheesy_taco_guac'],
  ['taco_salsa', 'sliced_avocado', 'fiesta_taco'],
  ['taco_guac', 'fresh_salsa', 'fiesta_taco'],
  ['fiesta_taco', 'cheese', 'supreme_taco'],
  ['cheesy_taco_salsa', 'sliced_avocado', 'supreme_taco'],
  ['cheesy_taco_guac', 'fresh_salsa', 'supreme_taco'],
  ['crispy_chips', 'sliced_avocado', 'guac_chips'],
];

const COMBO_MAP = new Map();
for (const [a, b, result] of COMBO_PAIRS) {
  COMBO_MAP.set(`${a}+${b}`, result);
  COMBO_MAP.set(`${b}+${a}`, result);
}

export function combineItems(itemA, itemB) {
  if (!itemA || !itemB) return null;
  return COMBO_MAP.get(`${itemA}+${itemB}`) || null;
}

// Restaurant menu definitions (used for order generation & visual recipe guide!)
export const RESTAURANTS = {
  burger_diner: {
    id: 'burger_diner',
    name: 'Burger Diner',
    subtitle: 'Classic 50s Retro Grill',
    accent: '#e6493a',
    floorA: '#f7efe2',
    floorB: '#e8d7be',
    wallColor: '#fff5e4',
    trimColor: '#d93d32',
    counterTop: '#f8f9fa',
    counterBase: '#c83b32',
    difficulty: 1,
    musicTempo: 124,
    menu: [
      { item: 'classic_burger', tier: 1, recipe: ['bun', 'cooked_patty'], steps: 'Grill Patty + Bun' },
      { item: 'crispy_fries',   tier: 1, recipe: ['raw_fries'], steps: 'Deep Fry Potatoes' },
      { item: 'soda',           tier: 1, recipe: ['soda'], steps: 'Tap Soda Fountain' },
      { item: 'cheeseburger',   tier: 1, recipe: ['bun', 'cooked_patty', 'cheese'], steps: 'Bun + Cooked Patty + Cheese' },
      { item: 'veggie_burger',  tier: 2, recipe: ['bun', 'chopped_lettuce', 'chopped_tomato', 'cheese'], steps: 'Bun + Chopped Lettuce & Tomato + Cheese' },
      { item: 'deluxe_burger',  tier: 2, recipe: ['bun', 'cooked_patty', 'cheese', 'chopped_lettuce', 'chopped_tomato'], steps: 'Cheeseburger + Chopped Lettuce & Tomato' },
    ],
  },
  sushi_bar: {
    id: 'sushi_bar',
    name: 'Sushi Bar',
    subtitle: 'Izakaya Precision & Flow',
    accent: '#e05a47',
    floorA: '#ecdcc3',
    floorB: '#dfcaa8',
    wallColor: '#f5efe6',
    trimColor: '#264653',
    counterTop: '#e7c99b',
    counterBase: '#2d4b5a',
    difficulty: 2,
    musicTempo: 120,
    menu: [
      { item: 'salmon_nigiri',   tier: 1, recipe: ['sushi_rice', 'sliced_salmon'], steps: 'Cook Rice + Slice Salmon' },
      { item: 'tuna_nigiri',     tier: 1, recipe: ['sushi_rice', 'sliced_tuna'], steps: 'Cook Rice + Slice Tuna' },
      { item: 'matcha_tea',      tier: 1, recipe: ['matcha_tea'], steps: 'Brew Matcha Tea' },
      { item: 'kappa_maki',      tier: 1, recipe: ['nori', 'sushi_rice', 'sliced_cucumber'], steps: 'Nori + Rice + Sliced Cucumber' },
      { item: 'california_roll', tier: 2, recipe: ['nori', 'sushi_rice', 'sliced_cucumber', 'sliced_avocado'], steps: 'Kappa Maki + Sliced Avocado' },
      { item: 'dragon_roll',     tier: 2, recipe: ['nori', 'sushi_rice', 'sliced_salmon', 'sliced_avocado'], steps: 'Nori + Rice + Sliced Salmon & Avocado' },
    ],
  },
  waffle_bistro: {
    id: 'waffle_bistro',
    name: 'Waffle Bistro',
    subtitle: 'Sunny Sweet Brunch Rush',
    accent: '#d97b29',
    floorA: '#f5f2ea',
    floorB: '#dcefe8',
    wallColor: '#fffaf0',
    trimColor: '#3ca387',
    counterTop: '#fffdf8',
    counterBase: '#45a88d',
    difficulty: 2,
    musicTempo: 128,
    menu: [
      { item: 'maple_waffle',       tier: 1, recipe: ['plain_waffle', 'maple_syrup'], steps: 'Bake Batter + Maple Syrup' },
      { item: 'caramel_latte',      tier: 1, recipe: ['caramel_latte'], steps: 'Brew Espresso Latte' },
      { item: 'fruit_cup',          tier: 1, recipe: ['sliced_strawberry', 'sliced_banana'], steps: 'Slice Strawberry + Slice Banana' },
      { item: 'berry_waffle',       tier: 1, recipe: ['plain_waffle', 'sliced_strawberry', 'whipped_cream'], steps: 'Waffle + Sliced Berry + Cream' },
      { item: 'choco_banana_waffle',tier: 2, recipe: ['plain_waffle', 'sliced_banana', 'choco_sauce'], steps: 'Waffle + Sliced Banana + Choco' },
      { item: 'royal_waffle',       tier: 2, recipe: ['plain_waffle', 'sliced_strawberry', 'choco_sauce', 'whipped_cream'], steps: 'Berry Waffle + Choco Sauce' },
    ],
  },
  taco_cantina: {
    id: 'taco_cantina',
    name: 'Taco Cantina',
    subtitle: 'Sizzling Fiesta Street Grill',
    accent: '#e67e22',
    floorA: '#f8ecd6',
    floorB: '#efd4b0',
    wallColor: '#fff3df',
    trimColor: '#1b9aaa',
    counterTop: '#fff7e8',
    counterBase: '#1b9aaa',
    difficulty: 2,
    musicTempo: 132,
    menu: [
      { item: 'street_taco',  tier: 1, recipe: ['tortilla', 'cooked_carnitas'], steps: 'Grill Carnitas + Tortilla' },
      { item: 'agua_fresca',  tier: 1, recipe: ['agua_fresca'], steps: 'Tap Lime Agua Fresca' },
      { item: 'crispy_chips', tier: 1, recipe: ['raw_chips'], steps: 'Fry Tortilla Strips' },
      { item: 'cheesy_taco',  tier: 1, recipe: ['tortilla', 'cooked_carnitas', 'cheese'], steps: 'Street Taco + Cheese' },
      { item: 'guac_chips',   tier: 1, recipe: ['crispy_chips', 'sliced_avocado'], steps: 'Crispy Chips + Sliced Avocado' },
      { item: 'fiesta_taco',  tier: 2, recipe: ['tortilla', 'cooked_carnitas', 'fresh_salsa', 'sliced_avocado'], steps: 'Street Taco + Fresh Salsa + Avocado' },
      { item: 'supreme_taco', tier: 2, recipe: ['tortilla', 'cooked_carnitas', 'cheese', 'fresh_salsa', 'sliced_avocado'], steps: 'Fiesta Taco + Cheese' },
    ],
  },
  pizzeria: {
    id: 'pizzeria',
    name: 'Brick Oven Pizzeria',
    subtitle: 'Assemble & Wood-Fire Bake',
    accent: '#c93c2b',
    floorA: '#f4e8d8',
    floorB: '#e3ccb2',
    wallColor: '#fbf1e4',
    trimColor: '#8f3a27',
    counterTop: '#f5ece0',
    counterBase: '#8f3a27',
    difficulty: 3,
    musicTempo: 130,
    menu: [
      { item: 'garlic_bread',     tier: 1, recipe: ['dough', 'mozzarella'], steps: 'Dough + Mozz → Bake in Oven' },
      { item: 'italian_soda',     tier: 1, recipe: ['italian_soda'], steps: 'Tap Italian Soda' },
      { item: 'margherita_pizza', tier: 1, recipe: ['dough', 'tomato_sauce', 'mozzarella'], steps: 'Dough + Sauce + Mozz → Oven' },
      { item: 'pepperoni_pizza',  tier: 1, recipe: ['dough', 'tomato_sauce', 'mozzarella', 'pepperoni'], steps: 'Margherita + Pepperoni → Oven' },
      { item: 'veggie_pizza',     tier: 2, recipe: ['dough', 'tomato_sauce', 'mozzarella', 'sliced_mushroom', 'sliced_pepper'], steps: 'Margherita + Shroom + Pepper → Oven' },
      { item: 'supreme_pizza',    tier: 2, recipe: ['dough', 'tomato_sauce', 'mozzarella', 'pepperoni', 'sliced_mushroom'], steps: 'Pepperoni + Sliced Shroom → Oven' },
    ],
  },
};

export const RESTAURANT_LIST = Object.values(RESTAURANTS);
