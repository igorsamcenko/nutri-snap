import { normalizeFoodItem } from '../models/food';
import { scaleNutritionPer100g } from '../services/nutrition';
import { hasTargets } from '../utils/targets';

// Only suggest familiar portions. No internet search or automatic diary entries.
export default function Remaining({targets, totals, foods, choose}) {
  if(!hasTargets(targets))return null;
  const kcal=targets.targetCalories-totals.calories;
  const protein=Math.max(0,targets.targetProtein-totals.protein);
  if(kcal<1)return null;
  const seen=new Set();
  const matches=[];
  for(const food of foods){
    const {per100g,name}=normalizeFoodItem(food);
    const grams=Number(food.servingGrams||food.weight);
    if(!per100g || !grams || grams<1 || grams>5000 || seen.has(name))continue;
    const values=scaleNutritionPer100g(per100g,grams);
    if(!values?.calories || values.calories>kcal)continue;
    seen.add(name);
    matches.push({food,grams,name,...values,score:Math.min(values.protein,protein)*4 + values.calories/kcal});
  }
  if(!matches.length)return null;
  return <details className="ns-card">
    <summary>Що вміститься в залишок дня?</summary>
    <p>До цілі · {Math.round(kcal)} ккал і {Math.round(protein)} г білка. Окремі варіанти з недавніх та обраних порцій. Перевір склад і свої обмеження.</p>
    {matches.sort((a,b)=>b.score-a.score).slice(0,3).map(x=>
      <button key={x.name} className="ns-banner" onClick={()=>choose(x.food,x.grams)}>{x.name} · {x.grams} {x.food.unit||'г'} · {x.calories} ккал · Б {x.protein} г</button>)}
  </details>;
}
