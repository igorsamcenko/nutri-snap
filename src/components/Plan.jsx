import {useState} from 'react';
import {CalendarDays, Check, Upload} from 'lucide-react';
import {amounts, categories, datePlus, plannedDay, planEntries, readMenu, slots} from '../utils/menu';
import {formatDateLabel} from '../utils';

function ScheduledMeal({meal,date,meals,setMeals,skip,skipped,search,notify}) {
  const [grams,setGrams]=useState(meal.items.map(item=>item.grams));
  const [edit,setEdit]=useState(false);
  const valid=grams.every(g=>Number(g)>0 && Number(g)<=5000);
  const changed=meal.items.some((x,i)=>Number(grams[i])!==x.grams);
  const entries=meals.filter(m=>m.date===date && m.slot===meal.id);
  const planned=Math.round(amounts(meal.items,meal.items.map(x=>x.grams)).calories);
  const actual=Math.round(entries.reduce((sum,x)=>sum+Number(x.calories),0));
  const save=()=>{
    if (!valid) return;
    const next=planEntries(meal,grams,date);
    const done=setMeals(prev=>prev.some(m=>m.date===date && m.slot===meal.id)?prev:[...next,...prev]);
    if(done) notify('Прийом записано','success');
  };
  return <section className="ns-card">
    <div className="ns-row"><h3>{slots[meal.id]}</h3><small>План · {planned} ккал</small></div>
    {entries.length ? <>
      <p><Check size={15}/> {entries[0].replacement?'Заміна':'Записано'} · {actual} ккал · {entries.map(x=>x.name).join(', ')}</p>
      <button onClick={()=>setMeals(prev=>prev.filter(m=>m.date!==date || m.slot!==meal.id))}>Скасувати запис із плану</button>
    </> : skipped ? <button onClick={()=>skip(false)}>Пропущено · повернути</button> : <>
      {meal.items.map(({name,unit},i)=><label className="ns-row" key={i}>{name}
        <span>{edit?<input type="number" min="0.1" max="5000" step="any" value={grams[i]} onChange={e=>setGrams(grams.map((g,j)=>i===j?e.target.value:g))}/>:grams[i]} {unit||'г'}</span>
      </label>)}
      <div className="ns-actions"><button className="ns-main" onClick={save} disabled={!valid}>{edit||changed?'Записати '+Math.round(amounts(meal.items,grams).calories)+' ккал':'З’їв за планом'}</button>
      <button onClick={()=>setEdit(!edit)}>{edit?'Згорнути':'Змінити порцію'}</button></div>
      <div className="ns-actions"><button onClick={()=>{search(categories[meal.id],meal.id)}}>Замінити прийом</button><button onClick={()=>skip(true)}>Пропустити</button></div>
    </>}
  </section>;
}

export default function Plan({journal,update,date,go,meals,setMeals,notify,search,calendar}) {
  const [draft,setDraft]=useState(null);
  const [start,setStart]=useState(date);
  const [error,setError]=useState('');
  const menu=journal.menu;
  const day=plannedDay(menu,date);
  async function pick(e) {
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    setError('');setDraft(null);setStart(date);
    try {
      if(file.size>1000000)throw new Error();
      setDraft(readMenu(JSON.parse(await file.text())));
    }catch{setError('Потрібен файл «Меню для NutriSnap» до 1 МБ. Перевір формат і поживні значення.')}
  }
  return <div>
    <div className="ns-row"><h2>Мій план</h2><button className="ns-link" onClick={calendar}><CalendarDays size={17}/> Календар</button></div>
    <section className="ns-card">
      {menu?<><b>{menu.start} — {datePlus(menu.start,6)}</b>
      <p>{menu.targets.targetCalories} ккал · Б {menu.targets.targetProtein} · Ж {menu.targets.targetFat} · В {menu.targets.targetCarbs} г</p></>:<>
      <h3>Меню на тиждень</h3><p>У конструкторі харчування обери «Меню для NutriSnap». Тут відкрий отриманий JSON-файл. Записи з’являться у щоденнику лише після підтвердження.</p>
      <a href="https://igorsamcenko.github.io/konstruktor-harchuvannya/" target="_blank" rel="noreferrer">Відкрити конструктор харчування ↗</a></>}
      <label className="ns-file"><Upload size={18}/> {menu?'Інше меню':'Вибрати файл'}<input type="file" accept=".json,application/json" onChange={pick}/></label>
      {error&&<p role="alert">{error}</p>}
      {draft&&<div><h3>{draft.targets.targetCalories} ккал на день</h3>
        <p>{draft.days.flat().length} прийомів · {draft.days.filter(x=>x.length).length} днів із меню. Дні тижня зберігаються. Цілі меню діють 7 днів. {menu?'Попередній план буде замінено. ':''}Записана їжа збережеться.</p>
        <label>Початок <input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
        {draft.days.map((_,i)=>start&&<p key={i}>{datePlus(start,i)} · {plannedDay({...draft,start},datePlus(start,i)).map(m=>slots[m.id]).join(', ')||'Без меню'}</p>)}
        <div className="ns-actions"><button disabled={!start} className="ns-main" onClick={()=>{
          if(update(prev=>({...prev,menu:{...draft,start},skips:{}}))){setDraft(null);go(start);document.querySelector('.app-content')?.scrollTo?.(0,0)}
        }}>Застосувати меню</button><button onClick={()=>setDraft(null)}>Скасувати</button></div></div>}
    </section>
    {menu&&<>
      <div className="ns-days">{menu.days.map((_,i)=>{
        const key=datePlus(menu.start,i);
        return <button key={key} aria-pressed={date===key} onClick={()=>go(key)}>{new Date(key+'T12:00').toLocaleDateString('uk-UA',{weekday:'short'})}<br/>{key.slice(-2)}</button>;
      })}</div>
      <h3>{formatDateLabel(date)}</h3>
      {!day?.length&&<p>На цю дату меню немає. Обери день вище.</p>}
      {day?.map(meal=>{
        const key=date+'-'+meal.id;
        return <ScheduledMeal key={key+JSON.stringify(meal.items)} {...{date,meal,meals,setMeals,notify,search}} skipped={journal.skips?.[key]} skip={value=>update(prev=>({...prev,skips:{...prev.skips,[key]:value}}))}/>;
      })}
      <button className="ns-link" onClick={()=>{if(confirm('Прибрати план і його цілі? Записані страви залишаться.'))update(prev=>({...prev,menu:null,skips:{}}))}}>Прибрати план</button>
    </>}
  </div>;
}
