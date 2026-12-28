import sys
M={
'target':('src/utils/targets.js','6.25*p.height','5*p.height'),
'nosave':('src/hooks/useLocalStorageState.js',"if (!safeSetItem(key, valueToStore)) return false;",""),
'undo':('src/App.jsx',"nextMeals.splice(Math.min(deletedIndex, nextMeals.length), 0, deletedMeal);",""),
'rename':('src/App.jsx',"useLocalStorageState('nutrisnap_meals', [])","useLocalStorageState('nutrisnap_meals_v3', [])"),
'broken':('src/hooks/useLocalStorageState.js',"if (!raw && isUnreadable(key)) return;",""),
'backup':('src/services/backup.js',"weight_log: appState.weightLog,",""),
'badfile':('src/App.jsx','console.error("Помилка імпорту даних:", error);','console.error("Помилка імпорту даних:", error); setMeals([]);'),
'menuday':('src/utils/menu.js','getDay()+6)%7','getDay()+5)%7'),
'photo':('src/App.jsx','setScannedCalories(confirmationDraft.calories ?? 0)','setScannedCalories(0)'),
'barcode':('src/App.jsx','if (customBarcodes && customBarcodes[cleanBarcode])','if (cleanBarcode === "x")'),
'wide':('src/index.css','.glass-card {','.glass-card { min-width: 480px;'),
'offline':('public/sw.js','return await cache.match(event.request) || cache.match(APP_SHELL_URL);','return Response.error();'),
}
if sys.argv[1]=='list': print(list(M)); sys.exit()
f,a,b=M[sys.argv[1]]; s=open(f,encoding='utf-8').read(); assert a in s,sys.argv[1]
open(f,'w',encoding='utf-8').write(s.replace(a,b,1)); print('ok',sys.argv[1])
