import { getTodayString, parseLocalDate, createMealId } from './index';
import { createMealEntryFromFoodItem } from '../models/food';

export const categories = { b:'Сніданок', s1:'Перший перекус', l:'Обід', s2:'Другий перекус', d:'Вечеря', sw:'Другий перекус' };
export const slots = { ...categories, sw:'Смаколик' };
export const nutrients = ['calories','protein','fat','carbs','fiber'];
const bounded = (x, max) => Number.isFinite(x) && x >= 0 && x <= max;
function check(ok) {
  if (!ok) throw new Error('Перевір файл. Потрібен експорт «Меню для NutriSnap» із конструктора харчування.');
}
export function readMenu(raw) {
  check(raw?.format === 'nutrisnap-menu-1' && Array.isArray(raw.days) && raw.days.length === 7 && raw.targets);
  const {targetCalories:k,targetProtein:p,targetFat:f,targetCarbs:c,targetFiber:fb} = raw.targets;
  check(k >= 1 && bounded(k,10000) && [p,f,c].every(x => bounded(x,2500)) && Math.abs(k-4*p-9*f-4*c)<=4);
  const days = raw.days.map(day => {
    check(Array.isArray(day) && day.length<=6 && new Set(day.map(m=>m.id)).size===day.length);
    return day.map(({id,items})=>{
      check(Object.hasOwn(slots,id) && Array.isArray(items) && items.length && items.length<=60);
      return { id, items:items.map(({name,grams,per100g,unit})=>{
        check(typeof name==='string' && name.trim() && name.length<=250 && grams>0 && bounded(grams,5000) && per100g);
        const values = {};
        for (const key of nutrients) {
          if(key==='fiber' && per100g[key]==null) continue;
          check(bounded(per100g[key],key==='calories'?1000:101));
          values[key]=per100g[key];
        }
        return {name,grams,per100g:values,...(unit==='мл'?{unit}:{})};
      }) };
    });
  });
  check(days.some(day=>day.length));
  return {format:raw.format, days, targets:{targetCalories:k,targetProtein:p,targetFat:f,targetCarbs:c,targetFiber:bounded(fb,200)?fb:null}};
}
export function datePlus(key,n) {
  const d=parseLocalDate(key);
  d.setDate(d.getDate()+n);
  return getTodayString(d);
}
export function plannedDay(menu,key) {
  if (!menu?.start || key<menu.start || key>datePlus(menu.start,6)) return null;
  return menu.days[(parseLocalDate(key).getDay()+6)%7];
}
export function amounts(items, grams) {
  return Object.fromEntries(nutrients.map(key=>[key,items.reduce((s,item,i)=>s+(item.per100g[key]||0)*Number(grams[i])/100,0)]));
}
export function planEntries(meal,grams,date) {
  return meal.items.map((item,i)=>({
    ...createMealEntryFromFoodItem(item, Number(grams[i]),{id:createMealId(),date,category:categories[meal.id]}),
    slot:meal.id, unit:item.unit, fiber100:item.per100g.fiber
  }));
}

export function restoreJournal(raw={}) {
  const {menu,skips={},days={},history={}}=raw;
  if(menu){
    check(/^\d{4}-\d{2}-\d{2}$/.test(menu.start) && datePlus(menu.start,0)===menu.start);
  }
  for(const value of [skips,days,history])check(value && typeof value==='object' && !Array.isArray(value));
  return {menu:menu?{...readMenu(menu),start:menu.start}:null,skips,days,history};
}
