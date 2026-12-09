/**
 * A Bopca's food and drink, matched to its safe room's restaurant (rules/safe-room-lists.ts gives each one a food
 * line, such as "Conveyor-belt sushi" or "Flame-grilled burgers"). menuKind reads that line; bopcaMenuFor gives the
 * menu: [name, gold, icon]. Safe room fare is cheap. Pure module: no Foundry globals.
 */

export type MenuItem = [name: string, gold: number, img: string]

const F = 'icons/consumables/food/'
const M = 'icons/consumables/meat/'
const D = 'icons/consumables/drinks/'
const G = 'icons/consumables/grains/'
const V = 'icons/consumables/vegetable/'
const FR = 'icons/consumables/fruit/'

const WATER: MenuItem = ['Bottled Water', 1, `${D}bottle-modern-capped.webp`]
const SODA: MenuItem = ['Soda', 2, `${D}drink-can-red.webp`]
const COFFEE: MenuItem = ['Coffee', 2, `${D}coffee.webp`]
const TEA: MenuItem = ['Hot Tea', 2, `${D}tea-jug-gourd-brown.webp`]
const JUICE: MenuItem = ['Orange Juice', 3, `${D}drink-orange.webp`]
const SHAKE: MenuItem = ['Milkshake', 4, `${D}coconut-fruit-milk.webp`]

export const BOPCA_MENUS = {
  burgers: [
    ['Cheeseburger', 5, `${F}steak-cooked-grilled-brown.webp`],
    ['Double Burger', 8, `${F}plate-steak-grilled-brown-green.webp`],
    ['Fries', 3, `${V}root-potato-brown.webp`],
    ['Onion Rings', 3, `${V}onion-yellow.webp`],
    ['Chicken Nuggets', 4, `${F}drumstick-fried-brown.webp`],
    SODA,
    SHAKE,
    WATER,
  ],
  chicken: [
    ['Fried Chicken Bucket', 12, `${F}drumstick-fried-brown.webp`],
    ['Two-Piece Chicken Meal', 6, `${F}cooked-drumstick-chicken-turkey-brown.webp`],
    ['Chicken Sandwich', 5, `${F}plate-chicken-grilled-mushroom-brown.webp`],
    ['Spicy Wings', 5, `${F}cooked-drumstick-bone-brown.webp`],
    ['Biscuit', 2, `${G}pastry-bread-brown.webp`],
    ['Coleslaw', 2, `${V}cabbage-head-leafy-green.webp`],
    ['Sweet Tea', 2, `${D}tea-jug-gourd-brown.webp`],
    SODA,
  ],
  pizza: [
    ['Pepperoni Pizza', 10, `${G}bread-loaf-orange.webp`],
    ['Cheese Pizza', 8, `${F}cheese-wheel-round-yellow.webp`],
    ['Slice of Pizza', 3, `${F}cheese-wedge-swiss-yellow.webp`],
    ['Garlic Bread', 3, `${V}garlic-white.webp`],
    ['Pasta Bowl', 6, `${F}plate-pasta-noodles-white-red.webp`],
    ['Garden Salad', 4, `${F}bowl-salad-green.webp`],
    SODA,
    WATER,
  ],
  mexican: [
    ['Crunchy Taco', 2, `${V}corn-cob-brown.webp`],
    ['Burrito', 6, `${F}bowl-ribs-meat-rice-mash-brown-white.webp`],
    ['Quesadilla', 5, `${F}cheese-cube-orange.webp`],
    ['Nachos', 4, `${V}corn-cob-green-yellow.webp`],
    ['Guacamole', 2, `${FR}avocado-cut-green.webp`],
    ['Horchata', 3, `${D}pitcher-dripping-white.webp`],
    SODA,
    WATER,
  ],
  sandwiches: [
    ['Footlong Sub', 7, `${G}bread-loaf-wheat-brown.webp`],
    ['Toasted Melt', 5, `${F}bread-toast-tan.webp`],
    ['Roast Beef Sandwich', 6, `${F}steak-aged-brown.webp`],
    ['Bag of Chips', 2, `${V}root-potato-sprout-brown.webp`],
    ['Cookie', 1, `${G}muffin.webp`],
    ['Lemonade', 2, `${FR}lemon-citrus-yellow.webp`],
    SODA,
    WATER,
  ],
  hotdogs: [
    ['Hot Dog', 3, `${F}sausage-bratwurst-mustard-red-yellow.webp`],
    ['Chili Dog', 4, `${F}bowl-stew-brown.webp`],
    ['Corn Dog', 3, `${V}corn-cob-white.webp`],
    ['Loaded Fries', 4, `${V}root-potato-brown.webp`],
    ['Bowl of Chili', 4, `${F}bowl-stew-tofu-potato-red.webp`],
    ['Root Beer', 2, `${D}alcohol-beer-mug-yellow.webp`],
    SODA,
    WATER,
  ],
  seafood: [
    ['Fish and Chips', 7, `${F}fish-fillet-steak-brown.webp`],
    ['Popcorn Shrimp', 6, `${M}shrimp-lobster-tail-pink.webp`],
    ['Fish Sandwich', 5, `${F}plate-fish-grilled-brown.webp`],
    ['Clam Chowder', 4, `${F}pot-soup-white.webp`],
    ['Hush Puppies', 2, `${G}pastry-bread-brown.webp`],
    ['Lemonade', 2, `${FR}lemon-citrus-yellow.webp`],
    SODA,
    WATER,
  ],
  sushi: [
    ['Salmon Nigiri', 4, `${M}salmon-fish-fillet-pink-gray.webp`],
    ['Tuna Roll', 5, `${M}tuna-fish-red.webp`],
    ['Shrimp Tempura Roll', 6, `${M}shrimp-lobster-tail-pink.webp`],
    ['Bento Box', 9, `${F}bowl-ribs-meat-rice-mash-brown-white.webp`],
    ['Miso Soup', 2, `${F}soup-broth-bowl-wooden-yellow.webp`],
    ['Edamame', 2, `${V}peas-pods-green.webp`],
    ['Green Tea', 2, `${D}tea-jug-gourd-brown.webp`],
    WATER,
  ],
  japanese: [
    ['Beef Bowl', 5, `${F}bowl-ribs-meat-rice-mash-brown-white.webp`],
    ['Curry Rice', 6, `${F}bowl-stew-brown.webp`],
    ['Tempura Bowl', 6, `${M}shrimp-lobster-tail-pink.webp`],
    ['Takoyaki', 4, `${M}octopus-tentacle-cut-purple.webp`],
    ['Onigiri', 2, `${G}sack-rice-open-brown.webp`],
    ['Miso Soup', 2, `${F}soup-broth-bowl-wooden-yellow.webp`],
    ['Green Tea', 2, `${D}tea-jug-gourd-brown.webp`],
    WATER,
  ],
  noodles: [
    ['Ramen', 7, `${F}soup-broth-bowl-wooden-yellow.webp`],
    ['Udon', 6, `${F}plate-pasta-noodles-white-red.webp`],
    ['Pho', 7, `${F}pot-soup-white.webp`],
    ['Pad Thai', 6, `${F}bowl-stew-tofu-potato-red.webp`],
    ['Gyoza', 4, `${G}pastry-bread-brown.webp`],
    ['Soft-Boiled Egg', 1, `icons/consumables/eggs/eggs-white.webp`],
    ['Iced Tea', 2, `${D}tea-jug-glowing-brown-pink.webp`],
    WATER,
  ],
  chinese: [
    ['Orange Chicken', 6, `${F}plate-chicken-grilled-mushroom-brown.webp`],
    ['Fried Rice', 4, `${G}sack-rice-open-brown.webp`],
    ['Chow Mein', 5, `${F}plate-pasta-noodles-white-red.webp`],
    ['Dumplings', 5, `${G}pastry-bread-brown.webp`],
    ['Bao Bun', 3, `${G}bread-loaf-boule-tan.webp`],
    ['Spring Roll', 2, `${V}cabbage-nappa-leafy-green.webp`],
    TEA,
    ['Soy Milk', 2, `${D}drink-carton.webp`],
  ],
  korean: [
    ['Korean Fried Chicken', 10, `${F}drumstick-fried-brown.webp`],
    ['Soy-Garlic Wings', 6, `${F}cooked-drumstick-glazed-turkey-leg.webp`],
    ['Kimbap', 4, `${G}sack-rice-open-brown.webp`],
    ['Tteokbokki', 4, `${F}bowl-stew-tofu-potato-red.webp`],
    ['Kimchi', 1, `${V}cabbage-nappa-leafy-green.webp`],
    ['Pickled Radish', 1, `${V}radish-daikon-white.webp`],
    ['Barley Tea', 2, `${D}tea-jug-gourd-brown.webp`],
    SODA,
  ],
  southAsian: [
    ['Chicken Biryani', 6, `${F}bowl-ribs-meat-rice-mash-brown-white.webp`],
    ['Vada Pav', 2, `${V}root-potato-brown.webp`],
    ['Masala Dosa', 4, `${G}bread-loaf-sliced-wheat-brown.webp`],
    ['Samosa', 2, `${G}pastry-bread-brown.webp`],
    ['Dal and Rice', 4, `${F}bowl-stew-brown.webp`],
    ['Gulab Jamun', 2, `${F}candy-pattie-pink-white.webp`],
    ['Masala Chai', 2, `${D}tea-jug-gourd-brown.webp`],
    ['Mango Lassi', 3, `${FR}mango-ripe-orange.webp`],
  ],
  middleEastern: [
    ['Chicken Shawarma Wrap', 5, `${F}cooked-kebab-meat-skewer-orange.webp`],
    ['Falafel Wrap', 4, `${V}peas-pod-green.webp`],
    ['Döner Plate', 7, `${F}cooked-kebab-meat-skewer-red.webp`],
    ['Hummus and Pita', 3, `${G}bread-loaf-boule-tan.webp`],
    ['Garlic Fries', 3, `${V}garlic-white.webp`],
    ['Tabbouleh', 3, `${V}arugula-leafy-lettuce-green.webp`],
    ['Ayran', 2, `${D}pitcher-dripping-white.webp`],
    ['Mint Tea', 2, `${D}tea-jug-gourd-brown.webp`],
  ],
  bakery: [
    ['Coffee', 2, `${D}coffee.webp`],
    ['Glazed Donut', 1, `${G}donut-baked-frosted.webp`],
    ['Croissant', 2, `${G}pastry-bread-brown.webp`],
    ['Muffin', 2, `${G}muffin.webp`],
    ['Breakfast Sandwich', 4, `${F}bread-toast-tan.webp`],
    ['Sausage Roll', 3, `${F}sausage-bratwurst-mustard-red-yellow.webp`],
    ['Hot Chocolate', 3, `${D}tea-jug-glowing-brown-pink.webp`],
    JUICE,
  ],
  sweets: [
    ['Bubble Tea', 4, `${D}tea-jug-glowing-brown-pink.webp`],
    ['Fruit Smoothie', 4, `${FR}strawberry-ripe-red.webp`],
    ['Soft-Serve Cone', 2, `${F}berries-cream-bowl-mint-red.webp`],
    ['Frozen Custard', 3, `${F}cheese-cube-gold.webp`],
    ['Fruit Cup', 3, `${FR}pineapple-ripe-yellow.webp`],
    ['Cinnamon Roll', 3, `${G}pastry-bread-brown.webp`],
    ['Iced Coffee', 3, `${D}coffee.webp`],
    WATER,
  ],
  potatoes: [
    ['Fries', 3, `${V}root-potato-brown.webp`],
    ['Poutine', 5, `${F}bowl-stew-brown.webp`],
    ['Loaded Baked Potato', 4, `${V}root-potato-leafy-brown.webp`],
    ['Cheese Fries', 4, `${F}cheese-cube-orange.webp`],
    ['Sweet Potato Fries', 3, `${V}root-potato-yam-orange.webp`],
    ['Gravy Cup', 1, `${F}soup-broth-bowl-wooden-yellow.webp`],
    SODA,
    WATER,
  ],
  breakfast: [
    ['Waffles', 4, `${G}waffle-golden-yellow.webp`],
    ['Hash Browns', 2, `${V}root-potato-brown.webp`],
    ['Bacon and Eggs', 5, `icons/consumables/eggs/egg-broken-yolk-yellow.webp`],
    ['Biscuits and Gravy', 4, `${G}pastry-bread-brown.webp`],
    ['Pancake Stack', 4, `${G}bread-loaf-orange.webp`],
    COFFEE,
    JUICE,
    WATER,
  ],
  rotisserie: [
    ['Half Roast Chicken', 8, `${F}chicken-bird-cooked.webp`],
    ['Chicken Quarter Meal', 5, `${F}cooked-drumstick-turkey-brown.webp`],
    ['Grilled Chicken Plate', 6, `${F}plate-chicken-grilled-mushroom-brown.webp`],
    ['Rice', 2, `${G}sack-rice-open-brown.webp`],
    ['Roast Potatoes', 2, `${V}root-potato-brown.webp`],
    ['Side Salad', 2, `${F}bowl-salad-green.webp`],
    SODA,
    WATER,
  ],
  plates: [
    ['Daily Plate', 6, `${F}bowl-ribs-meat-rice-mash-brown-white.webp`],
    ['Grilled Plate', 7, `${F}plate-steak-grilled-brown-green.webp`],
    ['Rice Bowl', 4, `${G}sack-rice-open-brown.webp`],
    ['Soup of the Day', 3, `${F}pot-soup-white.webp`],
    ['Side Salad', 2, `${F}bowl-salad-green.webp`],
    ['Pastry', 2, `${G}pastry-bread-brown.webp`],
    TEA,
    WATER,
  ],
} satisfies Record<string, MenuItem[]>

export type MenuKind = keyof typeof BOPCA_MENUS

/** Food-line words → menu, first match wins (so "Korean fried chicken" is Korean, not chicken). */
const RULES: [RegExp, MenuKind][] = [
  [/sushi|nigiri|bento/, 'sushi'],
  [/korean|kimbap/, 'korean'],
  [/gyudon|beef bowl|japanese|tempura|takoyaki|teppan|iron-plate|rice burger|teriyaki/, 'japanese'],
  [/ramen|\budon|ph[ởo](?![a-z])|noodle|pad thai/, 'noodles'],
  [/dim sum|dumpling|momo|chinese|soy milk|youtiao|hong kong|cha chaan/, 'chinese'],
  [/indian|biryani|vada pav|dosa|chaat|pulao|namkeen|chai|desi/, 'southAsian'],
  [/shawarma|falafel|kebab|d[öo]ner|gyros|souvlaki|manakish|tawook|koshari|\bful\b|çiğ|ćevapi|cevapi|esfiha|iskender|middle eastern|charcoal chicken|hummus/, 'middleEastern'],
  [/rotisserie|roast chicken|pollo a la brasa|grilled chicken|flame-grilled peri|peri-peri|portuguese/, 'rotisserie'],
  [/sausage roll|bakery|\bbakes\b|kaya|kopi|puff/, 'bakery'],
  [/completo|hot dog|\bdogs?\b|chili|sausage/, 'hotdogs'],
  [/taco|burrito|tex-mex|mexican|quesadilla|queso/, 'mexican'],
  [/pizza|pasta|slice/, 'pizza'],
  [/fish|seafood|shrimp/, 'seafood'],
  [/chicken|chook|wings|chickenjoy|cutlet/, 'chicken'],
  [/burger|slider|whopper/, 'burgers'],
  [/sub\b|subs|sandwich|baguette|bocadillo|montadit|deli|cheesesteak|roast beef|panini|wrap|rolls? and b[áa]nh|b[áa]nh m[ìi]|runza/, 'sandwiches'],
  [/fries|potato|poutine|croquette/, 'potatoes'],
  [/waffle|biscuit|breakfast|toast/, 'breakfast'],
  [/tea\b|boba|bubble|smoothie|juice|ice cream|soft serve|frozen|custard|shake|fruit|dessert|cake|sweets/, 'sweets'],
  [/coffee|kopi|donut|bakery|bake|pastr|croissant|viennoiser|bread|pie|pretzel|simit|blini|cr[êe]pe|cinnamon|muffin/, 'bakery'],
]

/** Which menu a restaurant's food line calls for; 'burgers' when there is no food line, 'plates' when nothing matches. */
export function menuKind(food: string): MenuKind {
  const text = String(food ?? '').toLowerCase().trim()
  if (!text) return 'burgers'
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? 'plates'
}

export const bopcaMenuFor = (food: string): MenuItem[] => BOPCA_MENUS[menuKind(food)]
