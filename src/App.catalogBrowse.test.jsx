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
});
