import { describe, it, expect } from 'vitest';
import { productCatalog } from '../data/products/index.js';
import { buildBasicCatalog, browseFoodLabel, catalogReviewReason, isBrandQuery, isCatalogBrowseSafe, matchesBrowseQuery } from './catalogBrowse.js';

const catalogue = buildBasicCatalog(productCatalog);
const results = query => catalogue.filter(f => matchesBrowseQuery(f,query));

describe('basic catalogue browse projection', () => {
  it('groups fresh apples and bananas without modifying original rows or nutrition', () => {
    const apples = results('яблуко');
    expect(apples).toHaveLength(1);
    expect(apples[0]).toMatchObject({name:'Яблуко свіже',calories:52,commonServingGrams:150,dataQuality:'typical'});
    expect(apples[0].variantCount).toBeGreaterThan(10);
    expect(results('банан')).toHaveLength(1);
    expect(productCatalog.some(f=>f.name==='Яблуко Голден')).toBe(true);
    expect(productCatalog.some(f=>f.name==='Яблуко 1 шт')).toBe(true);
  });
  it('does not silently combine milk fat percentages or lactose-free options', () => {
    expect(results('молоко 2,5').map(f=>f.name)).toEqual(expect.arrayContaining(['Молоко 2,5%','Молоко безлактозне 2.5%']));
    expect(results('молоко 2,5').every(f=>f.fat>=2.4&&f.fat<=2.6)).toBe(true);
    expect(results('молоко 2.5%').map(f=>f.id)).toEqual(results('молоко 2,5').map(f=>f.id));
    expect(results('молоко 3,2%').every(f=>f.name.includes('3,2%'))).toBe(true);
    expect(isBrandQuery('Галичина молоко 2,5',productCatalog)).toBe(true);
    expect(productCatalog.filter(f=>matchesBrowseQuery(f,'Галичина молоко 2,5')).some(f=>f.brand==='Галичина')).toBe(true);
    expect(isBrandQuery('молоко',productCatalog)).toBe(false);
  });
  it('matches by words rather than arbitrary substrings or barcode digits', () => {
    expect(matchesBrowseQuery({name:'Куряче філе сире'},'сир')).toBe(false);
    expect(matchesBrowseQuery({name:'Куряче філе сирий'},'сир')).toBe(false);
    expect(matchesBrowseQuery({name:'Молоко 1%',barcode:'4825000000000'},'молоко 2,5')).toBe(false);
    expect(matchesBrowseQuery({name:'Молоко 2,5%',barcode:'4820000000001'},'4820000000001')).toBe(true);
    expect(matchesBrowseQuery({name:'Молоко 2,5%',barcode:'4820000000001'},'0000000000000')).toBe(false);
  });
  it('retains raw and cooked staples separately', () => {
    expect(results('рис').some(f=>f.preparationState==='dry')).toBe(true);
    expect(results('рис').some(f=>f.preparationState==='cooked')).toBe(true);
    expect(results('куряча грудка').some(f=>f.preparationState==='raw')).toBe(true);
    expect(results('куряча грудка').some(f=>f.preparationState==='cooked')).toBe(true);
    expect(catalogue.length).toBeGreaterThanOrEqual(250);
    expect(catalogue.length).toBeLessThan(400);
  });
});

describe('catalogue safety and accurate labels', () => {
  it('flags contradictory values and non-human food but preserves personal corrections',()=>{
    const invalid={name:'Apple juice',source:'openfoodfacts',per100g:{calories:50,protein:9,fat:50,carbs:5}};
    expect(catalogReviewReason(invalid)).toContain('КБЖВ');
    expect(isCatalogBrowseSafe({name:'ласощі тріксі для собак преміо качка',source:'openfoodfacts'})).toBe(false);
    expect(isCatalogBrowseSafe({...invalid,isCustom:true})).toBe(true);
    expect(isCatalogBrowseSafe({name:'Молоко',source:'openfoodfacts',per100g:{calories:53,protein:3,fat:2.5,carbs:4.7}})).toBe(true);
  });
  it('does not label candied apples or apple cider as raw apples',()=>{
    const data={source:'usda-fndds',displayName:'Яблуко'};
    expect(browseFoodLabel({...data,name:'Apple, candied'}).displayName).toContain('цукати');
    expect(browseFoodLabel({...data,name:'Apple cider'}).displayName).toContain('сидр');
  });
});
