import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {dataset} from './dataset.mjs';

const DATA=await dataset();
const files=await Promise.all(['renderer.js','screens.js','lists.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')));
const states=new Map();
const render=vm.runInNewContext(files.join('\n')+`
  button=(root,label,x,y,to)=>root.links.set(label,to?.to);
  text=()=>{};
  frame=root=>root;
  icon=()=>{};
  action=(root,label,to)=>root.links.set(label,to.to);
  menu=(root,label,x,y,w,names)=>names.forEach(([name,to])=>action(root,name,to));
  table=(root,options)=>{root.rows=options.rows;assert.equal(!options.rows.length,!!options.empty)};
  grade=>{
    if(grade==='group')return listMaster('T-GROUP-34',{w:725,rows:roster(mainCourse.group).map(s=>({cells:[s.name,s.group]}))});
    const values=grade?afterGrade(grade):DEFAULT;
    const rows=roster(mainCourse.group).map(s=>({cells:resultCells(s,mainLesson).map(v=>String(v.key?values[v.key]:v))}));
    return listMaster('T-RESULTS-'+grade,{rows,w:CW});
  }
`,{DATA,assert,buildSet(name,models,w,h,draw){
  for(const model of models){
    const root={links:new Map()};
    draw(root,model);
    states.set(model.id,root);
  }
  return states;
}});
for(const grade of [0,2,4]){
  render(grade);
  const base='LIST-T-RESULTS-'+grade+'-';
  for(let search=0;search<=5;search++)for(let mark=0;mark<=4;mark++)for(let status=0;status<=2;status++){
    const id=base+[search,mark,status].join('-');
    const {rows,links}=states.get(id);
    const expected=[5,4,grade,3,2].filter((n,i)=>(!search||search===i+1)&&(!mark||n===mark+1)&&(!status||Boolean(n)===(status===2)));
    assert.deepEqual(Array.from(rows,r=>Number(r.cells[2])||0),expected);
    const clear=base+[0,mark,status].join('-');
    const opened=states.get(links.get('Поиск по фамилии'));
    if(search)assert.equal(links.get('Очистить поиск'),clear);
    for(let n=1;n<=4;n++)assert.equal(links.get(String(n+1)),base+[search,n===mark?0:n,status].join('-'));
    assert.equal(links.get('Без оценки'),base+[search,mark,status===1?0:1].join('-'));
    assert.equal(links.get('С оценкой'),base+[search,mark,status===2?0:2].join('-'));
    assert.equal(opened.links.get('Очистить поиск'),clear);
    if(search)assert.equal(opened.links.get(DATA.students[search-1].name.split(' ')[0]),id);
    if(search||mark||status)assert.equal(links.get('Сбросить'),base+'0-0-0');
    for(const to of links.values())if(to)assert.ok(states.has(to)&&to!==id);
  }
}
console.log('Проверено состояний преподавателя —',states.size);
const group=render('group');
const menuState=states.get(group.links.get('Поиск по фамилии'));
assert.equal(group.rows.length,5);
for(const row of group.rows){
  const surname=row.cells[0].split(' ')[0];
  assert(!group.links.has(surname));
  const match=states.get(menuState.links.get(surname));
  assert.equal(match.rows.length,1);
  assert.equal(match.rows[0],row);
  for(const label of ['Очистить поиск','Сбросить'])assert.equal(states.get(match.links.get(label)),group);
}
