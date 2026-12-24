import { useState } from 'react';
import { normalizeFoodItem } from '../models/food';
import { amounts, nutrients } from '../utils/menu';
import { createMealId } from '../utils';
import { scaleNutritionPer100g } from '../services/nutrition';

export default function Recipe({foods,save,select}) {
  const [open,setOpen]=useState(false);
  const [name,title]=useState('');
  const [query,search]=useState('');
  const [ingredients,change]=useState([]);
  const [weight,weigh]=useState('');
  const [portion,serve]=useState('150');
  const [error,setError]=useState('');
  if(!open)return <button className="ns-link" onClick={()=>setOpen(true)}>Свій рецепт</button>;
  const hits=query.trim().length>=2 ? foods.filter(food=>food.name?.toLowerCase().includes(query.trim().toLowerCase())).slice(0,8):[];
  const ready=ingredients.length>0 && ingredients.every(x=>x.grams>0 && x.grams<=20000) && weight>0 && weight<=50000 && portion>0 && portion<=weight*1 && portion<=5000;
  const total=amounts(ingredients,ingredients.map(x=>x.grams));
  const per100g=Object.fromEntries(nutrients.map(k=>[k,Math.round(total[k]*1000/weight)/10]));
  const values=ready?scaleNutritionPer100g(per100g,Number(portion)):null;
  function submit(){
    if(!ready||!name.trim())return;
    if(per100g.calories>1000||per100g.fat+per100g.protein+per100g.carbs>105)return setError('Перевір вагу готової страви та інгредієнтів.');
    const food={id:createMealId(),name:name.trim(),brand:'Мій рецепт',source:'custom',isCustom:true,
      ...per100g,per100g,weight:100,defaultPortionGrams:Number(portion),recipe:{ingredients,yieldGrams:Number(weight)}};
    if(!save(prev=>[food,...prev]))return setError('Не вдалося зберегти рецепт. Перевір вільне місце.');
    select(food);setOpen(false);title('');change([]);weigh('');setError('');
  }
  return <section className="ns-card">
    <h3>Власний рецепт</h3>
    <label className="ns-row">Назва<input maxLength={90} value={name} onChange={e=>title(e.target.value)}/></label>
    <p>Обирай продукти в тому стані, в якому їх зважував. Для сухої крупи обери суху, для вареної — варену.</p>
    <label className="ns-row">Знайти інгредієнт<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
    {hits.map((food,i)=>{
      const {per100g}=normalizeFoodItem(food);
      return per100g && <button className="ns-banner" key={i} onClick={()=>{change([...ingredients,{name:food.name,grams:100,per100g}]);search('')}}>{food.name} · {per100g.calories} ккал / 100 г</button>;
    })}
    {query.length>=2&&!hits.length&&<p>Немає збігів. Спробуй іншу назву.</p>}
    {ingredients.map((x,i)=><div className="ns-row" key={i}><label>{x.name} <input type="number" aria-label={x.name+' у грамах'} value={x.grams} onChange={e=>change(ingredients.map((y,j)=>j===i?{...y,grams:e.target.value}:y))}/> г</label>
      <button aria-label={'Прибрати '+x.name} onClick={()=>change(ingredients.filter((_,j)=>j!==i))}>×</button></div>)}
    <label className="ns-row">Вихід готової страви, г<input type="number" value={weight} onChange={e=>weigh(e.target.value)}/></label>
    <label className="ns-row">Моя порція, г<input type="number" value={portion} onChange={e=>serve(e.target.value)}/></label>
    {values?<p>Разом {Math.round(total.calories)} ккал · {per100g.calories} ккал на 100 г · {(weight/portion).toFixed(1)} порцій. У порції {values.calories} ккал · Б {values.protein} · Ж {values.fat} · В {values.carbs} г</p>:<p>Додай склад і вкажи вихід та порцію в грамах.</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="ns-actions"><button disabled={!ready||!name.trim()} className="ns-main" onClick={submit}>Зберегти рецепт</button><button onClick={()=>setOpen(false)}>Згорнути</button></div>
  </section>;
}
