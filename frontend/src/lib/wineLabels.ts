/*
 * X-Wines is in English, while everything users read is in Norwegian. The API values stay
 * in the URL and the filters. Values we have no translation for are shown as they are,
 * because the Full dataset can contain values that are not in the Test version.
 */
const BODY: Record<string, string> = {
  'Very light-bodied': 'Veldig lett',
  'Light-bodied': 'Lett',
  'Medium-bodied': 'Middels fyldig',
  'Full-bodied': 'Fyldig',
  'Very full-bodied': 'Veldig fyldig',
};

const ACIDITY: Record<string, string> = {
  Low: 'Lav',
  Medium: 'Middels',
  High: 'Høy',
};

const FOOD: Record<string, string> = {
  Aperitif: 'Aperitiff',
  Appetizer: 'Forrett',
  Barbecue: 'Grillmat',
  Beef: 'Storfe',
  'Blue Cheese': 'Blåmuggost',
  Cake: 'Kake',
  Chicken: 'Kylling',
  Chocolate: 'Sjokolade',
  'Cold Cuts': 'Kjøttpålegg',
  Cream: 'Fløtesauser',
  'Cured Meat': 'Spekemat',
  Fish: 'Fisk',
  'French Fries': 'Pommes frites',
  Fruit: 'Frukt',
  'Fruit Dessert': 'Fruktdessert',
  'Game Meat': 'Vilt',
  'Goat Cheese': 'Geitost',
  Grilled: 'Grillet mat',
  'Hard Cheese': 'Hardost',
  Lamb: 'Lam',
  'Lean Fish': 'Mager fisk',
  'Light Stews': 'Lette gryteretter',
  'Maturated Cheese': 'Modnet ost',
  Mushrooms: 'Sopp',
  Pasta: 'Pasta',
  Pizza: 'Pizza',
  Pork: 'Svin',
  Poultry: 'Fjærkre',
  'Rich Fish': 'Fet fisk',
  Risotto: 'Risotto',
  Salad: 'Salat',
  Seafood: 'Sjømat',
  Shellfish: 'Skalldyr',
  Snack: 'Snacks',
  'Soft Cheese': 'Myk ost',
  'Spicy Food': 'Krydret mat',
  'Sweet Dessert': 'Søt dessert',
  'Tomato Dishes': 'Tomatretter',
  Veal: 'Kalv',
  Vegetarian: 'Vegetar',
};

export const bodyLabel = (value: string) => BODY[value] ?? value;
export const acidityLabel = (value: string) => ACIDITY[value] ?? value;
export const foodLabel = (value: string) => FOOD[value] ?? value;

/** "Assemblage/Bordeaux Red Blend" and similar are all blends, so one word is enough. */
export function styleLabel(value: string): string {
  if (value === 'Varietal/100%') return 'Én drue';
  if (value.startsWith('Varietal/')) return 'Hovedsakelig én drue';
  if (value.startsWith('Assemblage/')) return 'Drueblanding';
  return value;
}
