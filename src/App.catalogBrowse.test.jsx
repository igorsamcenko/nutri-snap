// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { installBrowserStubs, readMeals, portionPreview } from './regression/helpers';
import { loadPackagedProductCatalog, loadGenericProductCatalog } from './data/products/extendedCatalog';

vi.mock('./services/openFoodFactsService', () => ({getProductByBarcode:vi.fn().mockResolvedValue(null),searchCachedProductsByName:vi.fn().mockResolvedValue([]),searchProductsByName:vi.fn().mockResolvedValue([])}));
vi.mock('./data/products/extendedCatalog', async importOriginal => {
  const original = await importOriginal();
  return {...original,loadPackagedProductCatalog:vi.fn().mockResolvedValue({products:[]}),loadGenericProductCatalog:vi.fn().mockResolvedValue({products:[]})};
});
beforeEach(()=>{vi.clearAllMocks();installBrowserStubs();});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('quick food search',()=>{
  it('uses a compact canonical result, not optional catalogues, and records an apple portion',async()=>{
    const {container}=render(<App/>);
    fireEvent.click(container.querySelector('.scan-fab'));
    const input=screen.getByLabelText('Пошук продуктів');
    fireEvent.change(input,{target:{value:'яблуко'}});
    await waitFor(()=>expect(container.querySelectorAll('.search-food-item')).toHaveLength(1));
    const row=container.querySelector('.search-food-item');
    expect(row.textContent).toContain('Яблуко свіже');
    expect(row.textContent).toContain('52 ккал');
    expect(loadPackagedProductCatalog).not.toHaveBeenCalled();
    expect(loadGenericProductCatalog).not.toHaveBeenCalled();
    fireEvent.click(row.querySelector('.search-food-select'));
    const dialog=screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button',{name:'1 шт. (150 г)'}));
    expect(portionPreview(dialog).calories).toBe(78);
    fireEvent.click(within(dialog).getByText('Додати й завершити'));
    expect(readMeals()[0]).toMatchObject({name:'Яблуко свіже',weight:150,calories:78});
  });
  it('retains correct brand-specific nutrition and does not show a generic alias as the brand',async()=>{
    const {container}=render(<App/>);fireEvent.click(container.querySelector('.scan-fab'));
    fireEvent.change(screen.getByLabelText('Пошук продуктів'),{target:{value:'Галичина молоко 2,5'}});
    await waitFor(()=>{const rows=[...container.querySelectorAll('.search-food-item')];expect(rows.some(row=>row.textContent.includes('Галичина')&&row.textContent.includes('55 ккал'))).toBe(true);expect(rows.some(row=>row.textContent.includes('Типові значення'))).toBe(false);});
    expect(loadGenericProductCatalog).not.toHaveBeenCalled();
  });
  it('shows categories immediately and filters with no optional catalogue imports', async () => {
    const {container}=render(<App/>);
    fireEvent.click(container.querySelector('.scan-fab'));
    const categories=screen.getByRole('region',{name:'Категорії продуктів'});
    const rows=()=>[...container.querySelectorAll('.search-food-item')];
    const select=key=>{
      if(!within(categories).queryByRole('button',{name:key,exact:true})) fireEvent.click(within(categories).getByRole('button',{name:'Змінити'}));
      fireEvent.click(within(categories).getByRole('button',{name:key,exact:true}));
    };
    expect(rows()).toHaveLength(8);
    expect(rows().map(row=>row.textContent).join(' ')).toContain('Риба та морепродукти');
    select('Молочне');
    expect(rows().length).toBeGreaterThan(5);
    expect(rows().every(row=>row.textContent.includes('Молочне'))).toBe(true);
    expect(rows().some(row=>row.textContent.includes('Куряче філе'))).toBe(false);
    select('Риба та морепродукти');
    expect(rows().some(row=>row.textContent.includes('Хек'))).toBe(true);
    expect(rows().some(row=>row.textContent.includes('Лосось сирий'))).toBe(true);
    select('Крупи та макарони');
    expect(rows()).toHaveLength(20);
    fireEvent.click(screen.getByRole('button',{name:'Показати ще продукти'}));
    expect(rows().length).toBeGreaterThan(20);
    expect(rows().every(row=>row.textContent.includes('Крупи та макарони'))).toBe(true);
    expect(loadPackagedProductCatalog).not.toHaveBeenCalled();
    expect(loadGenericProductCatalog).not.toHaveBeenCalled();
    select('Усі категорії');
    expect(rows()).toHaveLength(8);
    fireEvent.click(within(categories).getByRole('button',{name:'Ще категорії'}));
    select('Бобові');
    expect(rows().some(row=>row.textContent.includes('Квасоля'))).toBe(true);
    fireEvent.click(within(categories).getByRole('button',{name:'Моя база'}));
    expect(within(categories).getByRole('button',{name:'Моя база'}).getAttribute('aria-pressed')).toBe('true');
    select('Усі категорії');
    fireEvent.change(screen.getByLabelText('Пошук продуктів'),{target:{value:'яблуко'}});
    await waitFor(()=>expect(rows()).toHaveLength(1));
  });

  it('keeps provenance in compact food metadata and retains the scanner theme control', async () => {
    const {container}=render(<App/>);
    fireEvent.click(container.querySelector('.scan-fab'));
    const row=container.querySelector('.search-food-item');
    expect(row.querySelector('.catalog-food-name')).toBeTruthy();
    expect(row.querySelector('.catalog-food-source').textContent).toMatch(/Типов|Базов/);
    expect(row.querySelector('.search-food-select')).toBeTruthy();
    const theme=container.querySelector('.food-entry-theme');
    expect(theme.getAttribute('aria-label')).toBe('Змінити тему');
    fireEvent.click(theme);
    expect(container.querySelector('.food-entry-header')).toBeTruthy();
  });

});
