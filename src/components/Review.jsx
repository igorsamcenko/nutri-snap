import { useState } from 'react';
import { datePlus, plannedDay } from '../utils/menu';
import { getTodayString } from '../utils';
import { hasTargets, targetsFor } from '../utils/targets';

export function DayReview({date,journal,update,targets,meals}) {
  const day=journal.days?.[date]||{};
  const fiber=meals.filter(m=>Number.isFinite(m.fiber100));
  const log=patch=>update(prev=>({...prev,days:{...prev.days,[date]:{...prev.days?.[date],...patch}}}));
  return <details className="ns-card">
    <summary>{day.complete?'✓ День завершено':'Підсумок дня'}{day.training?' · Тренування':''}</summary>
    <p>Клітковина · {fiber.length?(fiber.reduce((s,m)=>s+m.fiber100*m.weight/100,0).toFixed(1)+' г'):'немає даних'} {targets.targetFiber?' / '+targets.targetFiber+' г':''} · відомо для {fiber.length} з {meals.length} позицій</p>
    <label className="ns-row">Тренувальний день<input type="checkbox" checked={!!day.training} onChange={e=>log({training:e.target.checked})}/></label>
    <a href="https://igorsamcenko.github.io/gym-program-generator/" target="_blank" rel="noreferrer">Відкрити тренування ↗</a>
    <p>Позначка не змінює калорійність.</p>
    {['Голод','Ситість','Енергія'].map(key=><label className="ns-row" key={key}>{key}
      <select value={day[key]||''} onChange={e=>log({[key]:e.target.value})}><option value="">Без оцінки</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}
    <p>1 — мінімум, 5 — максимум.</p>
    <button className="ns-main" disabled={!day.complete&&(!meals.length||date>getTodayString())}
      onClick={()=>log({complete:!day.complete,targets:hasTargets(targets)?targets:null})}>{day.complete?'Повернути до заповнення':'Завершити день'}</button>
  </details>;
}
const mean=values=>values.length?Math.round(values.reduce((s,n)=>s+n,0)/values.length*10)/10:'—';
export function Report({journal,meals,profile,weightLog,waterIntake}) {
  const [range,change]=useState(7);
  const [copied,mark]=useState('');
  const today=getTodayString();
  const dates=Array.from({length:range},(_,i)=>datePlus(today,i-range+1));
  const days=dates.filter(d=>journal.days?.[d]?.complete && meals.some(m=>m.date===d));
  const logged=meals.filter(m=>days.includes(m.date));
  const avg=key=>days.length?Math.round(logged.reduce((s,m)=>s+Number(m.totals?.[key]??m[key]??0),0)/days.length*10)/10:'—';
  const compared=days.filter(d=>hasTargets(targetsFor(journal,profile,d)));
  const diff=mean(compared.map(d=>logged.filter(m=>m.date===d).reduce((a,m)=>a+Number(m.totals?.calories??m.calories),0)-targetsFor(journal,profile,d).targetCalories));
  const water=dates.map(d=>Number(waterIntake[d])).filter(x=>x>0);
  const meanWeight=offset=>mean(Array.from({length:7},(_,i)=>Number(weightLog[datePlus(today,-offset-i)])).filter(x=>x>0));
  const planned=dates.flatMap(date=>(plannedDay(journal.menu,date)||[]).map(m=>({date,...m})));
  const recorded=planned.filter(row=>meals.some(m=>m.date===row.date&&m.slot===row.id)).length;
  const text=[
    'NutriSnap · '+dates[0]+' — '+today,
    'Завершено днів '+days.length+' із '+range+' · тренувань '+dates.filter(d=>journal.days?.[d]?.training).length,
    'Середнє за завершені дні · '+avg('calories')+' ккал · Б '+avg('protein')+' · Ж '+avg('fat')+' · В '+avg('carbs')+' г',
    'Різниця з цілями за '+compared.length+' дн. · '+diff+' ккал/день',
    'Вода · '+mean(water)+' мл за днями із записами ('+water.length+')',
    'Середня вага · останні 7 днів '+meanWeight(0)+' кг · попередні 7 днів '+meanWeight(7)+' кг',
    'Прийоми з поточного плану · записано '+recorded+' з '+planned.length+' · пропущено '+planned.filter(m=>journal.skips?.[m.date+'-'+m.id]).length,
    ['Голод','Ситість','Енергія'].map(key=>key+' '+mean(days.map(d=>Number(journal.days[d][key])).filter(n=>n>0))+'/5').join(' · ')
  ].join('\n');
  return <details className="ns-card"><summary>Звіт для мене й тренера</summary>
    <div className="ns-actions">{[7,14,30,90].map(n=><button key={n} className={range===n?'ns-main':''} onClick={()=>{change(n);mark('')}}>{n} дн.</button>)}</div>
    <p>Перевір звіт перед копіюванням. Дані нікуди не надсилаються.</p>
    <textarea aria-label="Звіт для тренера" readOnly rows={12} value={text} onFocus={e=>e.target.select()}/>
    <button onClick={async()=>{try{await navigator.clipboard.writeText(text);mark('Скопійовано')}catch{mark('Виділи текст і скопіюй вручну')}}}>Копіювати звіт</button> {copied}
  </details>;
}
