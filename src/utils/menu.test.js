import {describe,expect,it} from 'vitest';
import {readMenu,plannedDay,planEntries,restoreJournal,amounts} from './menu';
import {getWeeklyAverages} from '../selectors/meals';
import {automatic, targetsFor} from './targets';
import {createBackupPayload,prepareRestoreData} from '../services/backup';

const food={name:'Крупа',grams:150,per100g:{calories:110,protein:4,fat:1,carbs:21.25,fiber:3}};
const breakfast={id:'b',items:[food]};
const raw={format:'nutrisnap-menu-1',profile:{secret:'private'},days:[[breakfast],[],[],[],[],[],[]],targets:{targetCalories:2200,targetProtein:140,targetFat:72,targetCarbs:248}};
const menu={...readMenu(raw),start:'2026-03-27'};
describe('portable menu',()=>{
  it('preserves weekday over month and DST boundaries, without personal information',()=>{
    expect(menu.profile).toBeUndefined();
    expect(plannedDay(menu,'2026-03-30')).toEqual([breakfast]);
    expect(plannedDay(menu,'2026-03-23')).toBeNull();
    expect(plannedDay(menu,'2026-04-03')).toBeNull();
    expect(targetsFor({menu},{},'2026-03-30').targetCalories).toBe(2200);
  });
  it('rejects invalid plans before import',()=>{
    for(const patch of [{days:[]},{format:'wrong'},{targets:{...raw.targets,targetFat:-1}},{days:[[breakfast,breakfast],[],[],[],[],[],[]]}]){
      expect(()=>readMenu({...raw,...patch})).toThrow();
    }
    expect(()=>restoreJournal({menu:{...menu,start:'2026-02-31'}})).toThrow();
  });
  it('writes the actual portion independently of the plan',()=>{
    const [row]=planEntries(breakfast,[125],'2026-03-30');
    expect(row.totals.calories).toBe(138);
    expect(row.fiber100).toBe(3);
    expect(row.category).toBe('Сніданок');
    expect(amounts(breakfast.items,[150]).calories).toBe(165);
    expect(food.grams).toBe(150);
  });
  it('preserves the menu when restoring a backup',()=>{
    const backup=createBackupPayload({journal:{menu},meals:[]});
    expect(restoreJournal(prepareRestoreData(JSON.parse(JSON.stringify(backup))).journal).menu).toEqual(menu);
  });
  it('uses days with water independently of meals',()=>{
    expect(getWeeklyAverages([{water:600},{water:0,calories:500}])).toMatchObject({calories:500,water:600,loggedDays:1});
    expect(getWeeklyAverages([{water:800}]).water).toBe(800);
  });
  it('does not prescribe targets for an incomplete or underage profile',()=>{
    expect(automatic({})).toBeNull();
    expect(automatic({gender:'male',weight:60,height:165,age:15,activityLevel:'light'})).toBeNull();
  });
});
