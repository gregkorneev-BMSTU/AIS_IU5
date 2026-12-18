// Use the same row data and destinations in a new build and in the released file.
function listOptions(id,rows) {
  const values=i=>[...new Set(rows.map(r=>r.cells[i]))];
  const column=(i,label=v=>v)=>values(i).map(v=>[label(v),r=>r.cells[i]===v]);
  const surname=v=>v.split(' ')[0];
  if(id.startsWith('T-RESULTS'))return [
    scale.map(n=>[String(n),r=>r.cells[2]===String(n)]),
    [['Без оценки',r=>r.cells[2]==='—'],['С оценкой',r=>r.cells[2]!=='—']]
  ];
  if(id.startsWith('TABLE-STUDENTS'))return [column(1),[['Зверева',r=>r.cells[0]===targetStudent.name],
    ...(rows.some(r=>r.cells[0]===person.name)?[['Рыбина',r=>r.cells[0]===person.name]]:[])]];
  if(id.includes('GROUP-'))return [column(0,surname)];
  if(id==='S-TEACHERS')return [column(1)];
  return [column({'S-DISC':1,'S-GROUPS':2,'S-LESSONS':2}[id])];
}

function listMaster(id,options) {
  const {rows,w}=options;
  const groups=listOptions(id,rows);
  // Preserve the published variant IDs with the surname selector off.
  const result=id.startsWith('T-RESULTS');
  const key=choice=>'LIST-'+id+(result?'-0-':'-')+choice.join('-');
  const choices=groups.reduce((all,group)=>all.flatMap(a=>[0,...group.map((_,i)=>i+1)].map(n=>a.concat(n))),[[]]);
  const models=choices.map(choice=>({choice,id:key(choice)}));
  const height=52+85+Math.max(140,47*rows.length);
  const variants=buildSet('Фильтры · '+id,models,w,height,(root,{choice})=>{
    let x=0;
    groups.forEach((group,i)=>{
      if(result&&i===0){text(root,'Оценка',x,9,{size:14,color:C.body});x+=64;}
      group.forEach(([label],j)=>{
        const selected=choice[i]===j+1;
        const next=choice.slice();
        next[i]=selected?0:j+1;
        const width=label.length===1?42:Math.ceil(label.length*8.6+29);
        button(root,label,x,0,change(key(next)),{kind:selected?'primary':'secondary',width});
        x+=width+7;
      });
      x+=12;
    });
    if(x-12>w-115)throw Error('Слишком много фильтров '+id);
    const active=choice.some(Boolean);
    button(root,'Сбросить',w-110,0,active?change(models[0].id):null,{kind:active?'secondary':'disabled',width:110});
    const visible=rows.filter(row=>choice.every((n,i)=>!n||groups[i][n-1][1](row)));
    table(root,{...options,x:0,y:52,rows:visible,empty:visible.length?null:'Измените условия или нажмите «Сбросить».'});
  });
  return variants.get(models[0].id);
}

function readList(node) {
  const head=node.children[0].children;
  const rows=node.children.filter(n=>n.getPluginData('action')).map(n=>({
    cells:n.children.filter(c=>c.type==='TEXT').map(c=>c.characters),
    to:JSON.parse(n.getPluginData('action')).target
  }));
  if(rows.length<2||rows.some(r=>r.cells.length!==head.length))throw Error('Неизвестный состав списка '+node.parent.name);
  return {w:node.width,headers:head.map(c=>c.name),widths:head.map(c=>c.width),rows};
}

async function updateLists(fresh=false) {
  if(!fresh){
    await initialize();
    screenPage=figma.currentPage;
    if(screenPage.name!==PAGE)throw Error('Откройте страницу сценариев.');
  }
  const index=new Map(ownedNodes(screenPage).filter(n=>n.getPluginData('screen')).map(n=>[screenId(n),n]));
  if(index.has('LIST-S-DISC-0'))throw Error('Фильтры уже установлены.');
  for(const [id,n] of index)if(n.type==='FRAME')SCREENS.set(id,n);
  const before=new Set(screenPage.children.map(n=>n.id));
  bankY=Math.max(...screenPage.children.map(n=>n.y+n.height))+96;
  const old=[],mounts=[],sizes=[];
  LINKS.length=0;
  try {
    for(const id of ['S-DISC','S-GROUPS','S-LESSONS','S-TEACHERS','T-GROUP-34','S-GROUP-34',
      'TABLE-GROUP-0','TABLE-GROUP-1','TABLE-STUDENTS-0','TABLE-STUDENTS-1','T-RESULTS']){
      const parent=index.get(id);
      const grid=parent?.children.find(n=>n.name==='Список');
      if(!grid)throw Error('Не найдена таблица '+id);
      const options=readList(grid);
      old.push(grid);
      if(id.startsWith('T-RESULTS')){
        const masters=new Map();
        for(const model of gradeModels()){
          const tile=index.get(model.id)?.children.find(n=>n.name===id);
          if(!tile)throw Error('Нет проекции '+model.id);
          old.push(...tile.children);
          if(!masters.has(model.grade)){
            const rows=options.rows.map(r=>r.cells[0]===targetStudent.name?
              {...r,highlight:true,cells:[...r.cells.slice(0,2),model.values.grade,model.values.gradeStatus]}:r);
            masters.set(model.grade,listMaster(id+'-'+model.grade,{...options,rows}));
          }
          mounts.push(placeInstance(tile,masters.get(model.grade),grid.x,grid.y));
        }
      } else {
        const master=listMaster(id,options);
        if(parent.type==='COMPONENT'){
          sizes.push([parent,parent.height]);
          parent.resize(parent.width,master.height);
        }
        mounts.push(placeInstance(parent,master,grid.x,grid.y));
      }
    }
    await linkNative();
    const targets=new Map([...SCREENS,...VARIANTS]);
    for(const {node} of LINKS)readTransition(node,targets);
  } catch(error) {
    for(const mount of mounts)mount.remove();
    for(const [parent,h] of sizes)parent.resize(parent.width,h);
    for(const n of screenPage.children)if(!before.has(n.id))n.remove();
    throw error;
  }
  for(const node of old)node.remove();
  show('Фильтры добавлены. Проверено переходов — '+LINKS.length);
}

async function checkLists(){
  await initialize();
  const page=figma.currentPage;
  const nodes=ownedNodes(page);
  const index=new Map(nodes.filter(n=>n.getPluginData('screen')).map(n=>[screenId(n),n]));
  const links=nodes.filter(n=>n.getPluginData('action')&&parentPosition(n).id.startsWith('LIST-'));
  for(const node of links)readTransition(node,index);
  const ids=['T-RESULTS','S-STUDENTS','S-DISC','T-GROUP-34','LIST-T-RESULTS-0-0-0-1','LIST-T-RESULTS-2-0-1-0','LIST-T-RESULTS-4-0-3-0'];
  for(const id of ids)await upload(id+'.png',await index.get(id).exportAsync({format:'PNG'}));
  await upload('registry.json',utf8(JSON.stringify({links:links.length,ids})));
}

// Keep existing instances and their interactions in the published file.
async function removeTeacherSurname(){
  await initialize();
  if(figma.currentPage.name!==PAGE)throw Error('Откройте страницу сценариев.');
  const variants=ownedNodes(figma.currentPage).filter(n=>n.type==='COMPONENT'&&n.getPluginData('screen')&&/^LIST-T-RESULTS-\d-/.test(screenId(n)));
  const unused=variants.filter(n=>screenId(n).split('-')[4]==='1');
  const keep=variants.filter(n=>!unused.includes(n));
  if(unused.length!==45||keep.length!==45)throw Error('Неожиданный набор вариантов.');
  const changes=keep.map(n=>{
    const button=n.children.find(c=>c.name==='Переход: Зверева');
    const label=n.children.find(c=>c.type==='TEXT'&&c.characters==='Оценка');
    if(!button||!label)throw Error(screenId(n));
    return {button,offset:label.x,controls:n.children.filter(c=>c.x>=label.x&&c.x<n.width-110)};
  });
  for(const {button,offset,controls} of changes){
    for(const c of controls)c.x-=offset;
    button.remove();
  }
  for(const n of unused)n.remove();
  await checkLists();
}
