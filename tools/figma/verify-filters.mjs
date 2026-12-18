import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

export async function checkFilters(DATA,registry) {
  const states=new Map();
  let current;
  function action(_,label,route) {
    if(route) current.links.set(label,route.to);
  }
  const source=await Promise.all(['renderer.js','screens.js'].map(name=>readFile(new URL(name,import.meta.url),'utf8')));
  vm.runInNewContext(source.join('\n')+`
    ({frame,text,action,field,button,table}=stubs);
    buildResultFilters();
  `,{
    DATA,
    stubs:{
      frame:()=>({}), text(){}, action,
      field:(p,label,v,x,y,w,opts)=>action(p,label,opts.to),
      button:(p,label,x,y,to)=>action(p,label,to),
      table(member,opts){member.opts=opts;return {height:0};},
    },
    makeComponent:()=>({createInstance(){return this;}}),
    buildSet(name,models,w,h,draw) {
      for(const model of models) {
        current={links:new Map()};
        states.set(model.id,current);
        draw({appendChild(instance){current.table=instance.opts;}},model);
      }
      return states;
    },
  });
  const groups=['Все группы',...DATA.groups.map(g=>g.number)];
  const subjects=['Все дисциплины',...DATA.disciplines.map(d=>d.name)];
  const types=['Все виды',...DATA.lessons.map(l=>l.controlType)];
  const dates=['Все даты',...DATA.lessons.map(l=>l.date.split('-').reverse().join('.'))];
  assert.equal(states.size,324);
  for(const t of types.keys())for(const date of dates.keys()) {
    const id=(g,s,q,d,k=t,r=date)=>`F-${g}${s}-${['LIST','DESC','SEARCH','SEARCH-DESC'][2*q+d]}`+(k||r?`-T${k}D${r}`:'');

    for(const g of groups.keys())for(const s of subjects.keys())
      for(const q of [0,1])for(const d of [0,1]) {
        const key=id(g,s,q,d);
        const {links,table}=states.get(key);
        const names=DATA.students.filter(student=>
          (!g||student.group===groups[g])&&(!q||student.name.startsWith('Зверева '))&&
          DATA.courses.some(c=>c.group===student.group&&(!s||c.discipline===DATA.disciplines[s-1].id)&&
            DATA.lessons.some(l=>l.course===c.id&&(!t||l.controlType===types[t])&&(!date||l.date===DATA.lessons[date-1].date)))
        ).map(student=>student.name).sort((a,b)=>a.localeCompare(b,'ru'));
        if(d)names.reverse();
        assert.deepEqual(Array.from(table.rows,row=>row.cells[0]),names,key);
        assert.equal(table.desc,Boolean(d));
        assert(table.sort);
        assert.equal(Boolean(table.empty),!names.length);
        const expected=new Map([['Поиск по фамилии',id(g,s,1-q,d)],['Поменять сортировку',id(g,s,q,1-d)]]);
        groups.forEach((v,i)=>{if(i!==g)expected.set(v,id(i,s,q,d));});
        subjects.forEach((v,i)=>{if(i!==s)expected.set(v,id(g,i,q,d));});
        types.forEach((v,i)=>{if(i!==t)expected.set(v,id(g,s,q,d,i,date));});
        dates.forEach((v,i)=>{if(i!==date)expected.set(v,id(g,s,q,d,t,i));});
        if(g||s||q||d||t||date)expected.set('Сбросить','F-00-LIST');
        assert.deepEqual(links,expected,key);
        if(registry) {
          const actual=registry.transitions.filter(t=>t.from===key);
          assert.equal(actual.length,expected.size,key);
          assert(actual.every(t=>t.type==='CHANGE_TO'),key);
          assert.deepEqual(new Map(actual.map(t=>[t.label,t.target])),expected,key);
        }
      }
  }
  console.log('PASS: 324 выборки и 3563 перехода между ними.');
}

export async function checkDocumentFilters(DATA) {
  const states=new Map();
  let current;
  const source=await Promise.all(['renderer.js','screens.js'].map(name=>readFile(new URL(name,import.meta.url),'utf8')));
  vm.runInNewContext(source.join('\n')+`
    ({frame,text,button,table}=stubs);
    buildDocumentFilters();
  `,{
    DATA,
    stubs:{
      frame:()=>({}), text(){},
      button(p,label,x,y,to){current.buttons.push(to?.to);},
      table(p,opts){current.table=opts;},
    },
    buildSet(name,models,w,h,draw) {
      for(const model of models) {
        current={buttons:[]};
        states.set(model.id,current);
        draw({},model);
      }
      return states;
    },
  });
  assert.equal(states.size,81);
  for(const [id,{buttons,table}] of states) {
    const values=id.split('-').slice(1).map(Number);
    const expected=[1,2].filter(n=>values.every(v=>!v||v===n));
    assert.deepEqual(Array.from(table.rows,r=>r.to),expected.map(n=>n===1?'D-MAIN':'D-OTHER'),id);
    assert.equal(Boolean(table.empty),!expected.length);
    assert.equal(buttons.length,13);
    for(let i=0;i<12;i++){
      const next=values.slice();
      next[Math.floor(i/3)]=i%3;
      const target='DF-'+next.join('-');
      assert.equal(buttons[i],target===id?undefined:target,id);
    }
    assert.equal(buttons[12],values.some(Boolean)?'DF-0-0-0-0':undefined);
  }
  console.log('PASS: 81 сочетание фильтров ведомостей, переходы и сброс.');
}
