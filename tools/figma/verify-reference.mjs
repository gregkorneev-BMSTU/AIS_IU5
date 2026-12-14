import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { reference } from './dataset.mjs';

const load = name => readFile(new URL(name,import.meta.url),'utf8');
const frames = ['TEACHERS','GROUPS','DISC','SCHEDULE','SCHEDULE-35'].map(key=>'S-REF-'+key);

// Deliberately compute the expected fields from the source files, without importing
// the renderer or reusing its page slicing and column formatting functions.
async function expectedPages() {
  const source = JSON.parse(await load('../../data/reference/iu5-public.json'));
  const schedule = JSON.parse(await load('../../data/reference/schedule.json'));
  const ids = JSON.parse(await load('../../data/reference/ids.json'));
  const result = new Map();
  function add(screen, rows, perPage, source) {
    for(let i=0;i<rows.length;i+=perPage) {
      const page=i/perPage+1;
      const name=page===1?screen:screen+'-P'+page;
      result.set(name,{screen,source,rows:rows.slice(i,i+perPage),page,
        variant:rows.length>perPage?screen.slice(2)+'-P'+page:null});
    }
  }
  add(frames[0],source.teachers.map(t=>[t.name,t.position]),12,'Участники программы Центра ТОП-ИТ');
  add(frames[1],source.groups.map(g=>[
    g.group_number,'Номер подтверждён',schedule.updated_at[g.group_number]?'Открыть расписание':'В снимке нет расписания',
  ]),6,'ЛКС');
  const sections={mandatory:'Обязательная',variable:'Вариативная'};
  add(frames[2],source.curriculum.filter(r=>Object.hasOwn(ids.discipline,r.id)).map(r=>[
    r.discipline_name,sections[r.category]||'Выбор № '+r.elective_set,r.semesters.join(', '),
    String(r.lecture_hours),String(r.seminar_hours),String(r.lab_hours),
  ]),10,'Учебный план приёма 2025, Москва');
  for(const [screen,group] of [[frames[3],'ИУ5-34Б'],[frames[4],'ИУ5-35Б']]) {
    const rows=schedule.rows.filter(r=>r.group_number===group);
    assert.equal(rows.length,24);
    add(screen,rows.map(r=>[
      r.day,r.week,r.start+'–'+r.end,r.discipline_name,r.kind,r.location,
      ...(r.building?[r.building]:[]),r.teachers.length?r.teachers.join(', '):'Не указан',
    ]),6,'ЛКС');
    for(const spec of result.values())if(spec.screen===screen) {
      spec.group=group;
      spec.updated=schedule.updated_at[group];
      spec.period=schedule.period;
    }
  }
  assert.equal(result.size,14);
  return result;
}

// Inspect the generated table arguments before a Figma run. No PNG, file, registry
// or acceptance result is manufactured by this preflight.
export async function checkReferenceSource() {
  const script=await load('reference.js');
  const output=vm.runInNewContext(script+`
    const tables=[];
    referenceFrame=(key)=>key;
    referenceGrid=(key,y,columns,rows)=>{tables.push([key,rows.map(r=>r.cells)]);return {};};
    referenceChoice=note=text=()=>{};
    referencePageSet=(key,section,y,columns,format)=>{
      for(const page of referencePages(section)) tables.push([page.id,page.rows.map(format)]);
    };
    buildReference();
    JSON.stringify(tables);
  `,{REF:await reference(),X:272,CW:1136,C:{},note:null,text:null},{timeout:2000});
  const pages=await expectedPages();
  const actual=new Map(JSON.parse(output));
  assert.equal(actual.size,pages.size);
  for(const [name,{screen,variant,rows}] of pages) {
    const values=actual.get(variant||screen.slice(6));
    assert(values,name);
    assert.deepEqual(values.map(r=>r.flat().filter(x=>x!=null).map(String)),rows,name);
  }
  console.log('PASS: поля аргументов таблиц до рендера — 12/39/6/48, 14 представлений.');
}

function verifyLayers(shot,spec) {
  const {name,layers}=shot;
  assert(layers?.length,'Нет экспорта текстовых слоёв: '+name);
  const labels=layers.map(l=>l.text).join('\n');
  for(const text of ['Открытые справочные данные','14.12.2026',spec.source,
      ...(spec.group?[spec.group,spec.period,spec.updated]:[])])assert(labels.includes(text),name+' — '+text);
  const cells=layers.filter(l=>l.row);
  assert.equal(new Set(cells.map(l=>l.row)).size,spec.rows.length,name);
  const rows=spec.rows.map((_,i)=>cells.filter(l=>l.row===i+1).sort((a,b)=>a.x-b.x||a.y-b.y).map(l=>l.text));
  assert.deepEqual(rows,spec.rows,name+' — текст ячеек');
  for(const [i,a] of cells.entries()) {
    assert(a.size>=13&&a.w>0&&a.h>0&&a.x>=240&&a.y>=0&&a.x+a.w<=1440&&a.y+a.h<=800,
      name+' — границы '+a.text);
    for(const b of cells.slice(i+1)) {
      const overlapX=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
      const overlapY=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
      assert(overlapX<0.5||overlapY<0.5,name+' — перекрытие '+a.text+' / '+b.text);
    }
  }
}

export async function checkReferenceRegistry(registry) {
  const {screens,transitions,screenshots}=registry;
  const index=new Map(screens.map(s=>[s.id,s]));
  const pages=await expectedPages();
  const captures=screenshots.filter(s=>s.screen.startsWith('S-REF-'));
  assert.equal(captures.length,pages.size);
  assert.deepEqual(new Set(captures.map(s=>s.name)),new Set(pages.keys()));
  assert.deepEqual(new Set(screens.filter(s=>s.id.startsWith('S-REF-')).map(s=>s.id)),new Set(frames));
  assert.equal(new Set(screens.map(s=>s.node)).size,screens.length);
  assert.equal(registry.totals.frames,58+frames.length);
  assert.equal(registry.totals.variants,80+12);
  assert.equal(registry.totals.screenshots,80+pages.size);
  assert.equal(registry.totals.transitions,380+66);
  assert.equal(registry.totals.componentSets,11+3);
  for(const shot of captures) {
    const spec=pages.get(shot.name);
    assert.equal(shot.screen,spec.screen);
    assert.deepEqual(shot.states,spec.page===1?{}:{reference:spec.variant});
    verifyLayers(shot,spec);
  }
  // An edge to a mounted component means that its own reactions are available.
  // This is a structural check only, not evidence of state persistence in Present.
  const edges=new Map();
  for(const s of screens) {
    if(s.kind==='screen') {
      assert.deepEqual(s.bridges,['grade','student'],s.id);
      for(const id of ['G-0-VIEW-0','U-0-VIEW'])assert(s.mounts.includes(id),s.id+' → '+id);
    }
    const targets=new Set(s.mounts||[]);
    for(const target of targets)assert(index.has(target),s.id+' → '+target);
    edges.set(s.id,targets);
  }
  for(const t of transitions) {
    if(t.target)edges.get(t.from).add(t.target);
    if(t.type==='NAVIGATE')assert.equal(Boolean(t.reset),t.from==='LOGIN'&&t.target==='RESTART',t.label);
    if(frames.includes(t.from))assert(t.target==='S-HOME'||frames.includes(t.target),t.from+' → '+t.target);
    if(t.from.startsWith('REF-'))assert.equal(t.type,'CHANGE_TO');
  }
  const seen=new Set(['LOGIN']);
  for(const id of seen)for(const to of edges.get(id))seen.add(to);
  // The legacy, passive U-2-VIEW has no reactions. Check every frame, overlay,
  // reference state and the source of every actual interaction.
  for(const s of screens)if(['screen','overlay'].includes(s.kind)||s.id.startsWith('REF-')) {
    assert(seen.has(s.id),'Недостижимая вершина: '+s.id);
  }
  for(const t of transitions)assert(seen.has(t.from),'Недостижимая реакция: '+t.from+' → '+t.label);
  const route=(from,to,label)=>assert(transitions.some(t=>t.from===from&&t.target===to&&(!label||t.label===label)),from+' → '+to);
  for(const from of ['S-HOME','NAV-S','S-TEACHERS'])route(from,frames[0]);
  route('S-GROUPS',frames[1]);
  route('S-DISC',frames[2]);
  route('S-LESSONS',frames[3]);
  for(const from of frames) {
    route(from,'S-HOME');
    for(const to of frames.slice(0,4))if(to!==from)route(from,to);
  }
  for(const [to,group] of [[frames[3],'ИУ5-34Б'],[frames[4],'ИУ5-35Б']]) {
    route(frames[1],to,group);
    route(to===frames[3]?frames[4]:frames[3],to,group);
  }
  for(const {screen,variant,page} of pages.values())if(variant) {
    if(page===1)assert(index.get(screen).mounts.includes(variant),screen+' → '+variant);
    for(const other of pages.values())if(other.screen===screen&&other.page!==page) {
      route(variant,other.variant,String(other.page));
    }
  }
  console.log('PASS: текстовые слои 12/39/6/48, 14 снимков справочника, переходы и независимые проекции.');
}
