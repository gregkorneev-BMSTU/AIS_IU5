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
  table=(root,options)=>{root.rows=options.rows;assert.equal(!options.rows.length,!!options.empty)};
  grade=>{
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
  for(let search=0;search<=1;search++)for(let mark=0;mark<=4;mark++)for(let status=0;status<=2;status++){
    const id=base+[search,mark,status].join('-');
    const {rows,links}=states.get(id);
    const expected=[5,4,grade,3,2].filter((n,i)=>(!search||i===2)&&(!mark||n===mark+1)&&(!status||Boolean(n)===(status===2)));
    assert.deepEqual(Array.from(rows,r=>Number(r.cells[2])||0),expected);
    if(search||mark||status)assert.equal(links.get('Сбросить'),base+'0-0-0');
    for(const to of links.values())if(to)assert.ok(states.has(to)&&to!==id);
  }
}
console.log('Проверено состояний преподавателя —',states.size);
