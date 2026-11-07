import { describe, expect, it } from 'vitest';
import { acidityLabel, bodyLabel, foodLabel, styleLabel } from './wineLabels';

describe('wine labels', () => {
  it.each([
    ['Very light-bodied', 'Veldig lett'],
    ['Medium-bodied', 'Middels fyldig'],
    ['Very full-bodied', 'Veldig fyldig'],
  ])('translates body %s', (value, expected) => {
    expect(bodyLabel(value)).toBe(expected);
  });

  it('translates acidity', () => {
    expect(acidityLabel('High')).toBe('Høy');
  });

  it.each([
    ['Varietal/100%', 'Én drue'],
    ['Varietal/>75%', 'Hovedsakelig én drue'],
    ['Assemblage/Blend', 'Drueblanding'],
    ['Assemblage/Bordeaux Red Blend', 'Drueblanding'],
  ])('translates style %s', (value, expected) => {
    expect(styleLabel(value)).toBe(expected);
  });

  it('translates food pairings', () => {
    expect(foodLabel('Game Meat')).toBe('Vilt');
  });

  it('shows the original value when there is no translation, instead of nothing', () => {
    expect(foodLabel('Sushi')).toBe('Sushi');
    expect(bodyLabel('Chewy')).toBe('Chewy');
    expect(acidityLabel('Odd')).toBe('Odd');
    expect(styleLabel('Other')).toBe('Other');
  });
});
