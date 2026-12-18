const VARIANTS = new Map(), OVERLAYS = new Map(), MASTER_NODES = new Map();
const LAYERS_ABOVE_STATE = new Map();
const PROJECTIONS = {grade:new Map(),student:new Map()};
const registerGradeProjection = (id,draw) => PROJECTIONS.grade.set(id,draw);
const registerStudentProjection = (id,draw) => PROJECTIONS.student.set(id,draw);
const DOCKS = {grade:new Map(),student:new Map()};
const stateLabels={grade:'Оценка',student:'Карточка студента'};
let baselineCounts;
let bankY=0;

function placeInstance(parent,master,x,y) {
  const instance=master.createInstance(); parent.appendChild(instance); instance.x=x; instance.y=y;
  return instance;
}
function makeComponent(name,w,h,id) {
  const component=figma.createComponent(); screenPage.appendChild(component);
  component.resize(w,h); component.name=name; component.fills=[];
  component.x=9600; component.y=bankY; bankY+=h+24;
  tag(component,id,name,'Система','Компоненты','component');
  MASTER_NODES.set(id,component);
  return component;
}
function buildSet(name,models,w,h,draw) {
  const variants=new Map(), firstY=bankY;
  for(const [index,model] of models.entries()) {
    const component=figma.createComponent(); screenPage.appendChild(component);
    component.resize(w,h); component.fills=[]; component.name=model.label||`Состояние=${model.id}`;
    const rowsPerColumn=72;
    component.x=9600+Math.floor(index/rowsPerColumn)*(w+24);
    component.y=firstY+(index%rowsPerColumn)*(h+24);
    tag(component,model.id,model.label||model.id,'Система',name,'variant');
    draw(component,model);
    variants.set(model.id,component);
    VARIANTS.set(model.id,component);
  }
  const set=figma.combineAsVariants([...variants.values()],screenPage);
  set.name=name; set.x=9600; set.y=bankY;
  bankY+=set.height+96;
  return variants;
}
function buildModalShield() {
  const states=[{id:'SHIELD-A',next:'SHIELD-B'},{id:'SHIELD-B',next:'SHIELD-A'}];
  const variants=buildSet('Подложка диалога',states,W,H,(root,{next})=>{
    const veil=frame(root,'Затемнение',0,0,W,H,'#192840');
    veil.opacity=.42;
    // Present hit-tests reactions through decorative layers. Identical shield states consume clicks under the form.
    action(veil,'Оставить диалог открытым',change(next));
  });
  return variants.get(states[0].id);
}
function parentPosition(node) {
  let x=0,y=0;
  let root=node;
  while(root && !root.getPluginData('screen')) {
    x+=root.x; y+=root.y;
    root=root.parent;
  }
  if(!root)throw Error(`У слоя «${node.name}» нет владельца`);
  return {x,y,id:screenId(root)};
}
function bindProjections() {
  const bindingsByRole={grade:new Map(),student:new Map()};
  for(const {node,key} of BINDINGS) {
    const {x,y,id}=parentPosition(node), type=key==='email'?'student':'grade';
    const bindings=bindingsByRole[type].get(id)||[];
    bindings.push({node,key,x,y}); bindingsByRole[type].set(id,bindings);
    node.visible=false;
  }
  for(const [type,records] of Object.entries(bindingsByRole)) {
    for(const [id,bindings] of records) {
      const original=PROJECTIONS[type].get(id);
      PROJECTIONS[type].set(id,(parent,model)=>{
        for(const {node,key,x,y} of bindings) {
          const clone=node.clone(); parent.appendChild(clone);
          clone.characters=model.values[key]; clone.x=x; clone.y=y; clone.visible=true;
        }
        if(original)original(parent,model);
      });
    }
  }
}
function buildBridge(type,models) {
  const slots=[...PROJECTIONS[type]];
  const label=stateLabels[type];
  // Each view uses just one clipped sparse region of the same matching instance.
  // Slot zero carries state through screens without a visible projection.
  const variants=buildSet(`${label} · общее состояние`,models,(slots.length+1)*W,H,(root,model)=>{
    slots.forEach(([_id,draw],i)=>{
      const tile=frame(root,_id,(i+1)*W,0,W,H);
      tile.clipsContent=true;
      draw(tile,model);
    });
  });
  const primary=variants.get(models[0].id);
  const defaultTiles=type==='grade'?new Set(['T-GRADE-ZVEREVA-KEYS']):new Set(['S-STUDENTS','S-PERSON-RYBINA']);
  const visibility=slots.map(([id],i)=>{
    const property=primary.parent.addComponentProperty(id,'BOOLEAN',defaultTiles.has(id));
    for(const variant of variants.values())variant.children[i].componentPropertyReferences={visible:property};
    return property;
  });
  for(const [id,root] of SCREENS) {
    const index=slots.findIndex(([key])=>key===id)+1;
    const dock=frame(root,`Проекция / ${label}`,0,0,W,H);
    dock.clipsContent=true;
    const instance=primary.createInstance(); dock.appendChild(instance);
    instance.name=`${label} — единое состояние`;
    instance.setProperties(Object.fromEntries(visibility.map((key,i)=>[key,i+1===index])));
    instance.x=-index*W; instance.y=0;
    dock.setPluginData('projection',type);
    DOCKS[type].set(id,dock);
  }
}
function ownedNodes(parent) {
  return parent.children.filter(node=>node.type!=='INSTANCE').flatMap(node=>
    'children' in node?[node,...ownedNodes(node)]:[node]);
}
function inventory(pages) {
  const nodes=pages.flatMap(ownedNodes);
  return {
    frames:nodes.filter(node=>node.type==='FRAME'&&node.getPluginData('screen')&&JSON.parse(node.getPluginData('screen')).kind!=='overlay').length,
    components:nodes.filter(node=>node.type==='COMPONENT'&&node.parent.type!=='COMPONENT_SET').length,
    componentSets:nodes.filter(node=>node.type==='COMPONENT_SET').length,
    variants:nodes.filter(node=>node.type==='COMPONENT'&&node.parent.type==='COMPONENT_SET').length,
    transitions:nodes.reduce((count,n)=>count+(n.reactions?.length||0),0),
  };
}
async function initialize() {
  if(!/^АИС ИУ5.*оптимизация/i.test(figma.root.name))throw Error('Для сборки откройте отдельную копию «АИС ИУ5 — Оптимизация».');
  await figma.loadAllPagesAsync();
  await loadTypography();
  const library=figma.root.children.find(p=>p.name===LIBRARY);
  if(!library)throw Error('Страница компонентов ЛР 3.1 отсутствует.');
  for(const [name,id] of Object.entries({...icons,primary:'4:6',secondary:'4:12'})) {
    const component=library.findOne(n=>n.type==='COMPONENT'&&n.getSharedPluginData('iu5','sourceId')===id)
      ||await figma.getNodeByIdAsync(id);
    if(component?.type!=='COMPONENT')throw Error(`Исходный компонент отсутствует: ${name} (${id})`);
    COMPONENTS.set(name,component);
  }
}
async function linkNative() {
  const targets=new Map([...SCREENS,...OVERLAYS,...VARIANTS]);
  const entries=[];
  for(const {node,label,route} of LINKS) {
    const from=parentPosition(node).id;
    if(from===route.to)continue;
    const navigation=route.navigation||'NAVIGATE';
    const dest=targets.get(route.to);
    if(navigation!=='CLOSE'&&!dest)throw Error(`Не найден переход ${from} → ${route.to}`);
    const effect=navigation==='CLOSE'?{type:'CLOSE'}:{
      type:'NODE',destinationId:dest.id,navigation,transition:null,
      ...(route.reset||navigation==='OVERLAY'?{resetInteractiveComponents:true}:{}),
    };
    node.name=`Переход: ${label}`;
    entries.push({node,from,label,route,navigation,effect});
  }
  for(let i=0;i<entries.length;i+=40)await Promise.all(entries.slice(i,i+40).map(({node,effect})=>
    node.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[effect]}])));
  return entries.map(({node,from,label,route,navigation})=>{
    const entry={from,label,target:route.to||null,type:navigation,node:node.id};
    node.setPluginData('action',JSON.stringify(entry));
    return entry;
  });
}
function labelGroup(title,x,y) {
  text(screenPage,title,x,y,{size:31,weight:'semibold',color:C.blueDark});
}
async function buildPrototype() {
  await initialize();
  const previous=figma.root.children.filter(p=>p.name===PAGE);
  // Accepted pre-catalogue release 5dda67e, including the Lab 3.1 library.
  // A new draft may contain only the library, so counting its pages is misleading.
  baselineCounts={frames:58,components:52,componentSets:11,variants:80,transitions:380,overlays:1,screenshots:80};
  screenPage=figma.createPage(); screenPage.name='Сборка компактного прототипа';
  await figma.setCurrentPageAsync(screenPage);
  try {
    loginScreens(); homeScreens(); directories('t'); directories('s'); staffStudents();
    teacherResults(); staffFilters(); analytics(); documents(); pdfDialog(); buildReference();
    modalShield=buildModalShield();
    bindProjections();
    buildBridge('grade',gradeModels());
    buildBridge('student',studentModels);
    for(const [id,layer] of LAYERS_ABOVE_STATE)SCREENS.get(id).appendChild(layer);
    labelGroup('Вход и повторный запуск',0,-100);
    labelGroup('Преподаватель',0,3900);
    labelGroup('Сотрудник кафедры',0,7900);
    labelGroup('Компоненты и варианты',9600,-100);
    labelGroup('Навигация',-420,-100);
    labelGroup('Оверлеи',-1200,2550);
    await linkNative();
    await updateLists(true);
    const start=SCREENS.get('LOGIN');
    screenPage.flowStartingPoints=[{nodeId:start.id,name:'АИС ИУ5 · основной сценарий'}];
    screenPage.name=PAGE;
    screenPage.setPluginData('baseline',JSON.stringify(baselineCounts));
    screenPage.selection=[start]; figma.viewport.scrollAndZoomIntoView([start]);
    await figma.setFileThumbnailNodeAsync(start);
    for(const obsolete of previous)obsolete.remove();
    figma.notify(`Готово: ${SCREENS.size} фреймов, ${inventory([screenPage]).transitions} связей · вход ${start.id}`,{timeout:14000});
    return screenPage;
  } catch(error) {
    const library=figma.root.children.find(p=>p.name===LIBRARY);
    await figma.setCurrentPageAsync(library);
    screenPage.remove();
    throw error;
  }
}

const sampleStates=[
  ['T-ADD-ERROR','T-GRADE-ZVEREVA-KEYS',{grade:'G-0-ERROR-0'}],
  ['T-ADD-MENU','T-GRADE-ZVEREVA-KEYS',{grade:'G-0-MENU-0'}],
  ['T-ADD-SAVED','T-GRADE-ZVEREVA-KEYS',{grade:'G-2-ENTERED-0'}],
  ['T-EDIT-SAVED','T-GRADE-ZVEREVA-KEYS',{grade:'G-4-CORRECTED-0'}],
  ['S-GRADE-ZVEREVA-KEYS-2','S-GRADE-ZVEREVA-KEYS',{grade:'G-2-VIEW-0'}],
  ['S-STUDENT-ERROR','S-STUDENTS',{student:'U-0-ERROR'}],
  ['S-STUDENT-GROUP-ERROR','S-STUDENTS',{student:'U-0-GROUP-ERROR'}],
  ['S-STUDENT-READY','S-STUDENTS',{student:'U-0-READY'}],
  ['S-STUDENT-CREATED','S-STUDENTS',{student:'U-1-CREATED'}],
  ['S-GROUP-35-NEW','S-GROUP-35',{student:'U-1-VIEW'}],
  ['S-STUDENT-EDIT','S-PERSON-RYBINA',{student:'U-1-CHANGE'}],
  ['S-STUDENT-SAVED','S-PERSON-RYBINA',{student:'U-2-UPDATED'}],
  ['R-SEARCH','R-ALL',{grade:'G-2-VIEW-0',filters:'F-00-SEARCH'}],
  ['R-BOTH','R-ALL',{grade:'G-2-VIEW-0',filters:'F-11-LIST'}],
  ['R-EMPTY','R-ALL',{filters:'F-12-LIST'}],
  ['R-DESC','R-ALL',{filters:'F-00-DESC'}],
  ['A-MAIN-2','A-MAIN',{grade:'G-2-VIEW-0'}],
  ['A-MAIN-4','A-MAIN',{grade:'G-4-VIEW-0'}],
  ['A-ATTENTION-2','A-ATTENTION',{grade:'G-2-VIEW-0'}],
  ['D-MAIN-4','D-MAIN',{grade:'G-4-VIEW-0'}],
  ['D-PDF-OPTIONS','D-MAIN',{grade:'G-4-VIEW-0',pdf:'PDF-11-OPTIONS'}],
  ['D-PDF-SAVED','D-MAIN',{grade:'G-4-VIEW-0',pdf:'PDF-11-SAVED'}],
];
function exportSpec(screens) {
  return [...screens.map(({id})=>[id,id,id==='S-PERSON-RYBINA'?{student:'U-1-VIEW'}:{}]),...sampleStates,
    ...(screens.some(s=>s.id.startsWith('S-REF-'))?referenceSamples():[])];
}

// Follow only owned nodes. A master occurring inside a component instance is listed on
// its own master, never recursively expanded on the screens that reuse it.
async function mountedMasters(root) {
  const instances=[];
  function walk(node) {
    for(const child of node.children) {
      if(!child.visible)continue;
      if(child.type==='INSTANCE')instances.push(child);
      else if('children' in child)walk(child);
    }
  }
  walk(root);
  const masters=await Promise.all(instances.map(n=>n.getMainComponentAsync()));
  const tags=masters.map(m=>m&&m.getPluginData('screen')).filter(Boolean);
  return [...new Set(tags.map(t=>JSON.parse(t).id))];
}
function readTransition(node,index) {
  const entry=JSON.parse(node.getPluginData('action'));
  const reaction=node.reactions[0];
  const effect=reaction?.actions?.[0]||reaction?.action;
  if(reaction?.trigger?.type!=='ON_CLICK'||!effect||
      (entry.type==='CLOSE'?effect.type!=='CLOSE':
        effect.navigation!==entry.type||effect.destinationId!==index.get(entry.target)?.id)) {
    throw Error('Несоответствие реакции Figma: '+entry.from+' → '+entry.label);
  }
  return {...entry,node:node.id,...(effect.resetInteractiveComponents?{reset:true}:{})};
}
async function collectRegistry(page) {
  if(!page)throw Error('Сначала соберите компактную страницу прототипа.');
  await page.loadAsync();
  const owned=ownedNodes(page);
  const nodes=owned.filter(node=>node.getPluginData('screen'));
  const all=nodes.map(node=>({...JSON.parse(node.getPluginData('screen')),node:node.id}));
  const index=new Map(all.map((record,i)=>[record.id,nodes[i]]));
  for(let i=0;i<all.length;i+=16)await Promise.all(all.slice(i,i+16).map(async record=>{
    const node=index.get(record.id);
    const mounts=await mountedMasters(node);
    if(mounts.length)record.mounts=mounts;
    if(record.kind==='screen')record.bridges=node.children.filter(n=>n.visible&&n.children?.[0]?.type==='INSTANCE')
      .map(n=>n.getPluginData('projection')).filter(Boolean);
  }));
  const screens=all.filter(n=>n.kind==='screen');
  const transitions=owned.filter(n=>n.getPluginData('action')).map(node=>readTransition(node,index));
  const library=figma.root.children.find(p=>p.name===LIBRARY);
  await library.loadAsync();
  const totals=inventory([page,library]);
  const specs=exportSpec(screens);
  if(index.has('F-11-SEARCH-DESC'))specs.push(
    ['R-BOTH-DESC','R-ALL',{grade:'G-2-VIEW-0',filters:'F-11-DESC'}],
    ['R-BOTH-SEARCH','R-ALL',{grade:'G-2-VIEW-0',filters:'F-11-SEARCH-DESC'}],
  );
  const registry={
    library:inventory([library]),
    page:page.id,start:page.flowStartingPoints[0]?.nodeId,fileKey:figma.fileKey||null,
    before:JSON.parse(page.getPluginData('baseline')),totals:{...totals,overlays:1,screenshots:specs.length},
    screens:all,transitions,
    screenshots:specs.map(([name,screen,states])=>({name,screen,states})),
  };
  return {registry,index};
}
function exportScene(index,working,id,states) {
  const base=index.get(id);
  if(!Object.keys(states).length)return base;
  const scene=base.clone();
  working.appendChild(scene);
  for(const [key,value] of Object.entries(states)) {
    if(key==='pdf') {
      const overlay=frame(scene,'Диалог поверх ведомости',(W-640)/2,(H-419)/2,640,419);
      placeInstance(overlay,index.get(value),0,0);
      continue;
    }
    const dock=scene.children.find(n=>n.getPluginData('projection')===key);
    const name=key==='reference'?'Страницы справочника':'Выборка результатов';
    const target=dock?dock.children[0]:scene.children.find(n=>n.name===name);
    if(!target)throw Error('У '+id+' отсутствует слой '+key);
    const parent=target.parent;
    const position=parent.children.findIndex(c=>c.id===target.id);
    if(position<0)throw Error('Не найдена позиция экземпляра '+key);
    const variant=index.get(value);
    if(!variant)throw Error('Не найден вариант '+value);
    const replacement=placeInstance(parent,variant,target.x,target.y);
    if(dock) {
      const props=Object.fromEntries(Object.entries(target.componentProperties).filter(([,p])=>p.type==='BOOLEAN').map(([k,p])=>[k,p.value]));
      replacement.setProperties(props);
    }
    target.remove();
    parent.insertChild(position,replacement);
  }
  return scene;
}

// The same scene produces both the PNG and the evidence. Ignore hidden branches,
// including inactive student/grade projections. Coordinates are relative to the frame.
function captureReferenceLayers(scene) {
  const result=[];
  const origin=scene.absoluteBoundingBox;
  function walk(node) {
    if(!node.visible||node.opacity===0)return;
    if(node.type==='TEXT') {
      const b=node.absoluteBoundingBox;
      const grid=node.parent.parent;
      // Grid child zero is the header. Linked rows are renamed by linkNative.
      const row=grid?.name==='Справочная таблица'&&node.parent.height>36
        ?grid.children.findIndex(c=>c.id===node.parent.id):0;
      if(b)result.push({text:node.characters,x:b.x-origin.x,y:b.y-origin.y,w:b.width,h:b.height,size:node.fontSize,
        ...(row>0?{row}:{})});
    } else if('children' in node)node.children.forEach(walk);
  }
  walk(scene);
  return result;
}
async function exportPrototype(page=figma.root.children.filter(p=>p.name===PAGE).at(-1)) {
  const {registry,index}=await collectRegistry(page);
  const specs=registry.screenshots;
  const working=figma.createPage(); working.name='Временный экспорт PNG';
  try {
    for(const [i,spec] of specs.entries()) {
      const {name,screen,states}=spec;
      show(`PNG ${i+1} / ${specs.length} · ${name}`);
      const scene=exportScene(index,working,screen,states);
      try {
        if(screen.startsWith('S-REF-'))spec.layers=captureReferenceLayers(scene);
        const bytes=await scene.exportAsync({format:'PNG',constraint:{type:'SCALE',value:1.5}});
        await upload(`${name}.png`,bytes);
      } finally { if(scene!==index.get(screen))scene.remove(); }
    }
  } finally { working.remove(); }
  await upload('registry.json',utf8(JSON.stringify(registry,null,2)+'\n'));
  show(`Готово: ${specs.length} PNG и реестр.`);
}
async function finalizePrototype() {
  if(!/^АИС ИУ5.*оптимизация/i.test(figma.root.name))throw Error('Откройте проверенную копию «АИС ИУ5 — Оптимизация».');
  const page=figma.root.children.filter(p=>p.name===PAGE).at(-1);
  if(!page?.getPluginData('baseline'))throw Error('Компактная страница отсутствует.');
  await figma.setCurrentPageAsync(page);
  for(const other of figma.root.children.filter(n=>['Интерактивный прототип','Редактируемые экраны','Проверка Starter'].includes(n.name)))other.remove();
  for(const collection of (await figma.variables.getLocalVariableCollectionsAsync()))if(collection.name==='Проверка Starter')collection.remove();
  show('Проверенная страница и библиотека ЛР 3.1 готовы к экспорту FIG.');
}

// Replace only the generated selector. Preserve screen IDs, grade projection and flow links.
async function updateResultFilters() {
  await initialize();
  screenPage=figma.currentPage;
  if(screenPage.name!==PAGE)throw Error('Откройте страницу сценариев АИС ИУ5.');
  const {index}=await collectRegistry(screenPage);
  const old=index.get('F-00-LIST');
  const pane=index.get('R-ALL')?.children.find(n=>n.type==='INSTANCE'&&n.name==='Выборка результатов');
  if(!old||!pane||(await pane.getMainComponentAsync())?.id!==old.id||old.parent.type!=='COMPONENT_SET')
    throw Error('Не найдена стандартная выборка результатов.');
  if(index.has('F-00-LIST-T1D0'))throw Error('Фильтры уже обновлены.');
  const oldSet=old.parent;
  const tables=[...index].filter(([id])=>/^TABLE-R-\d+$/.test(id)).map(([,node])=>node);
  for(const [id,node] of index)if(id.startsWith('S-GRADE-'))SCREENS.set(id,node);
  const before=new Set(screenPage.children.map(n=>n.id));
  bankY=Math.max(...screenPage.children.map(n=>n.y+n.height))+96;
  try {
    const master=buildResultFilters();
    const links=await linkNative();
    const targets=new Map([...SCREENS,...VARIANTS]);
    for(const {node} of LINKS)readTransition(node,targets);
    pane.swapComponent(master);
    if((await pane.getMainComponentAsync()).id!==master.id)throw Error('Не удалось заменить выборку.');
    show(`Обновлено: ${VARIANTS.size} вариантов, ${links.length} переходов.`);
  } catch(error) {
    pane.swapComponent(old);
    for(const node of screenPage.children)if(!before.has(node.id))node.remove();
    throw error;
  }
  oldSet.remove();
  for(const node of tables)node.remove();
}

// Patch only the original document table, retaining the existing frame and its incoming links.
async function updateDocumentFilters() {
  await initialize();
  screenPage=figma.currentPage;
  if(screenPage.name!==PAGE)throw Error('Откройте страницу сценариев АИС ИУ5.');
  const {index}=await collectRegistry(screenPage);
  const list=index.get('D-LIST');
  const old=list?.children.find(n=>n.name==='Список'&&n.type==='FRAME');
  if(!old||!['D-MAIN','D-OTHER'].every(id=>index.has(id))||index.has('DF-0-0-0-0'))
    throw Error('Исходная таблица ведомостей не найдена или уже обновлена.');
  for(const id of ['D-MAIN','D-OTHER'])SCREENS.set(id,index.get(id));
  const before=new Set(screenPage.children.map(n=>n.id));
  bankY=Math.max(...screenPage.children.map(n=>n.y+n.height))+96;
  try {
    const master=buildDocumentFilters();
    await linkNative();
    const targets=new Map([...SCREENS,...VARIANTS]);
    for(const {node} of LINKS)readTransition(node,targets);
    placeInstance(list,master,X,193);
  } catch(error) {
    for(const node of screenPage.children)if(!before.has(node.id))node.remove();
    throw error;
  }
  old.remove();
  figma.currentPage.selection=[list];
  figma.viewport.scrollAndZoomIntoView([list]);
}
