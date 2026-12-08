async function probePlan() {
  if (!/import-check|оптимизация/i.test(figma.root.name)) throw Error('Откройте проверочную копию.');
  await figma.loadAllPagesAsync();
  await loadTypography();
  const page=figma.createPage(); page.name='Проверка Starter';
  await figma.setCurrentPageAsync(page);
  const a=frame(page,'Проверка / Изменение',0,0,800,400,C.bg);
  const b=frame(page,'Проверка / Чтение',900,0,800,400,C.bg);
  const c=frame(page,'Проверка / Повтор',1800,0,800,400,C.bg);
  text(a,'Измените оценку и откройте следующий экран',30,20,{size:20});
  text(b,'Оценка на другом экране',30,20,{size:20});
  text(c,'Смена роли и повторный переход',30,20,{size:20});
  const masters=[];
  const slots=[];
  for(const grade of ['Нет','Есть']) {
    const m=figma.createComponent(); m.resize(640,165); m.fills=[]; m.name=`Оценка=${grade}`; m.y=600+masters.length*230;
    const edit=frame(m,'Форма',0,0,240,64,C.subtle,{radius:8});
    const btn=button(edit,grade==='Нет'?'Поставить 2':'Сбросить оценку',9,9,null,{width:205});
    const read=frame(m,'Сведения',275,0,270,64,C.subtle,{radius:8});
    text(read,grade==='Нет'?'Оценка отсутствует':'Оценка 2 сохранена',12,17,{size:16});
    masters.push(m); slots.push({edit,btn,read});
  }
  const set=figma.combineAsVariants(masters,page); set.name='Проверка переноса варианта';
  const editProp=set.addComponentProperty('Форма','BOOLEAN',false);
  const readProp=set.addComponentProperty('Сведения','BOOLEAN',false);
  const link=async(node,target,navigation,more={})=>node.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:target.id,navigation,transition:null,...more}]}]);
  for(const [i,{edit,read,btn}] of slots.entries()) {
    edit.componentPropertyReferences={visible:editProp}; read.componentPropertyReferences={visible:readProp};
    await link(btn,masters[1-i],'CHANGE_TO');
  }
  for(const [index,root] of [a,b,c].entries()) {
    const instance=masters[0].createInstance(); root.appendChild(instance);
    instance.name='Оценка — единое состояние'; instance.x=30; instance.y=110;
    instance.setProperties({[editProp]:index===0,[readProp]:index!==0});
  }
  await link(button(a,'Следующий',30,300,null),b,'NAVIGATE');
  await link(button(b,'Сменить роль',30,300,null),c,'NAVIGATE');
  await link(button(c,'Повторить',30,300,null),a,'NAVIGATE',{resetInteractiveComponents:true});
  const overlay=frame(page,'Проверка · Оверлей',2850,0,300,150,C.white,{border:C.border,radius:12});
  await link(button(b,'Диалог',200,300,null),overlay,'OVERLAY');
  await button(overlay,'Закрыть',40,65,null).setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'CLOSE'}]}]);
  const collection=figma.variables.createVariableCollection('Проверка Starter');
  const flag=figma.variables.createVariable('смена состояния',collection,'BOOLEAN');
  flag.setValueForMode(collection.defaultModeId,false);
  const flagAction={type:'SET_VARIABLE',variableId:flag.id,variableValue:{type:'BOOLEAN',resolvedType:'BOOLEAN',value:true}};
  const probes={setVariable:[flagAction],multiple:[flagAction,{type:'BACK'}],conditional:[{type:'CONDITIONAL',conditionalBlocks:[{actions:[{type:'BACK'}]}]}]};
  const verdict={};
  for(const [name,actions] of Object.entries(probes)) {
    try {
      await frame(page,name,3200,0,52,30).setReactionsAsync([{trigger:{type:'ON_CLICK'},actions}]);
      verdict[name]='доступно';
    } catch(error) { verdict[name]=String(error); }
  }
  const result={page:page.id,start:a.id,verdict};
  page.setPluginData('probe',JSON.stringify(result));
  text(a,JSON.stringify(verdict,null,2),30,215,{size:12,width:735});
  figma.currentPage.selection=[a]; figma.viewport.scrollAndZoomIntoView([a]);
  figma.notify(`Проверка Starter · Вход ${a.id}`,{timeout:15000});
}
