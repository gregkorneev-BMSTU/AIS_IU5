if (!AUTO) figma.showUI(__html__, {width:520,height:410,title:'АИС ИУ5'});
const show = status => { if (!AUTO) figma.ui.postMessage({status}); };

async function upload(file, bytes) {
  const response=await fetch('http://localhost:47315/'+file,{method:'POST',body:bytes});
  if(!response.ok)throw Error(`Локальный приёмник вернул ${response.status} для ${file}`);
}
function utf8(value) {
  return Uint8Array.from(encodeURIComponent(value).replace(/%([a-f\d]{2})/gi,(_,code)=>String.fromCharCode(parseInt(code,16))),c=>c.charCodeAt(0));
}
async function audit() {
  await figma.loadAllPagesAsync();
  const pages=figma.root.children.map(page=>({page:page.name,...inventory([page]),flow:page.flowStartingPoints}));
  const styles=(await figma.getLocalTextStylesAsync()).map(s=>[s.name,s.fontName,s.fontSize]);
  const result=JSON.stringify({pages,styles},null,2);
  show(result);
  await upload('source-inventory.json',utf8(result));
}
let busy=false;
let buildStarted=false;
if(!AUTO)figma.ui.onmessage=message=>{ if(message.command)run(message.command); };
async function run(command) {
  if(busy)return;
  busy=true;
  try {
    show('Выполняется…');
    if(command==='group-search')await addTeacherSearch(true);
    if(command==='teacher-search')await addTeacherSearch();
    if(command==='check-lists')await checkLists();
    if(command==='lists')await updateLists();
    if(command==='documents')await updateDocumentFilters();
    if(command==='filters')await updateResultFilters();
    if(command==='audit')await audit();
    if(command==='probe')await probePlan();
    let built;
    if(command==='build'||command==='build-export') {
      if(buildStarted)throw Error('Для повторной сборки закройте и снова запустите плагин. Экспорт доступен в текущем сеансе.');
      buildStarted=true;
      built=await buildPrototype();
      show('Прототип собран.');
    }
    if(command==='finalize'||command==='finalize-export')await finalizePrototype();
    if(command==='export'||command==='build-export'||command==='finalize-export')await exportPrototype(built);
    if(AUTO)figma.closePlugin('Команда выполнена.');
  } catch(error) {
    const details=`${String(error)}\n${error.stack||''}`;
    show(details);
    if(AUTO) {
      figma.notify(String(error),{timeout:30000,error:true});
      await upload('plugin-error.txt',utf8(details)).catch(()=>{});
      figma.closePlugin(String(error));
    }
  } finally {busy=false;}
}
