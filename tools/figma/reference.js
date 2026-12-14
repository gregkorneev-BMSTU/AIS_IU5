// The public catalogue owns no grade or student projection. Only its local pages change.
const referenceTabs = [
  ['TEACHERS', 'Преподаватели'],
  ['DISC', 'Дисциплины'],
  ['GROUPS', 'Учебные группы'],
  ['SCHEDULE', 'Расписание'],
];
const referenceGroups = [
  ['ИУ5-34Б', 'SCHEDULE'],
  ['ИУ5-35Б', 'SCHEDULE-35'],
];
const referenceScreen = key => 'S-REF-' + key;
const referencePage = (key, page) => 'REF-' + key + '-P' + page;
function referenceSections() {
  return [
    {key:'DISC', rows:REF.disciplines, perPage:10},
    ...referenceGroups.map(([group,key])=>({
      key, group, rows:REF.schedule.rows.filter(row=>row.group_number===group), perPage:6,
    })),
  ];
}
function referencePages({key,rows,perPage}) {
  return Array.from({length:Math.ceil(rows.length/perPage)}, (_,i)=>({
    id:referencePage(key,i+1), label:'Страница='+(i+1), first:i*perPage,
    rows:rows.slice(i*perPage,(i+1)*perPage),
  }));
}
function referenceSamples() {
  return referenceSections().flatMap(section=>referencePages(section).slice(1).map(page=>
    ['S-'+page.id,referenceScreen(section.key),{reference:page.id}]));
}
function referenceChoice(p,label,x,y,width,selected,to) {
  const box=frame(p,label,x,y,width,36,selected?C.lightBlue:C.white,
    {radius:7,border:selected?C.blue:C.border});
  text(box,label,0,8,{size:14,weight:selected?'semibold':'medium',
    color:selected?C.blueDark:C.body,align:'CENTER',width});
  if(!selected)action(box,label,to);
}
function referenceFrame(key,source) {
  const title='Справочник кафедры';
  const date=formatDate(REF.schedule.retrieved_on);
  const f=make(referenceScreen(key),title,'s',title,source+'   ·   Снимок '+date);
  chip(f,'Открытые справочные данные',X+361,101,{tone:'green'});
  button(f,'На рабочий стол',X+CW-188,94,'S-HOME',{width:188});
  const active=key==='SCHEDULE-35'?'SCHEDULE':key;
  referenceTabs.forEach(([target,name],i)=>{
    referenceChoice(f,name,X+i*286,176,278,target===active,referenceScreen(target));
  });
  return f;
}

// Measured, vertically centred text keeps long course names and multiple rooms readable.
function referenceGrid(parent,y,columns,rows,rowHeight,footer=false) {
  const width=columns.reduce((sum,[,w])=>sum+w,0);
  if(width!==CW)throw Error('Проверьте ширину справочника');
  const grid=frame(parent,'Справочная таблица',0,y,CW,40+rowHeight*rows.length+(footer?56:0),
    C.white,{radius:10,border:C.border});
  grid.clipsContent=true;
  const header=frame(grid,'Заголовки',0,0,CW,40,C.subtle);
  let x=0;
  for(const [name,w] of columns) {
    text(header,name,x+10,11,{size:13,weight:'semibold',color:C.body});
    x+=w;
  }
  rows.forEach(({cells,to},i)=>{
    const row=frame(grid,'Строка '+(i+1),0,40+i*rowHeight,CW,rowHeight,to?C.lightBlue:C.white);
    line(row,0,0,CW);
    let offset=0;
    cells.forEach((value,j)=>{
      const w=columns[j][1];
      const values=Array.isArray(value)?value.filter(Boolean):[value];
      const layers=values.map((v,k)=>text(row,String(v),offset+10,0,{
        width:w-20,size:k?13:14,weight:j===0?'medium':'regular',
        color:k?C.muted:to?C.blueDark:C.body,
      }));
      const height=layers.reduce((sum,n)=>sum+n.height,0);
      if(height>rowHeight-2)throw Error('Не помещается строка справочника: '+values.join(' '));
      let top=Math.round((rowHeight-height)/2);
      for(const layer of layers){layer.y=top;top+=layer.height;}
      offset+=w;
    });
    if(to) {
      icon(row,'right',CW-35,Math.round((rowHeight-16)/2));
      action(row,cells[0],to);
    }
  });
  return grid;
}

function referencePageSet(f,section,y,columns,format,rowHeight) {
  const {key,rows,perPage,group}=section;
  const pages=referencePages(section);
  const height=40+perPage*rowHeight+56;
  const variants=buildSet(group?'Расписание '+group:'Дисциплины ИУ5',pages,CW,height,(root,page)=>{
    const grid=referenceGrid(root,0,columns,page.rows.map(r=>({cells:format(r)})),rowHeight,true);
    const top=grid.height-56;
    line(grid,0,top,CW);
    text(grid,`Записи ${page.first+1}–${page.first+page.rows.length} из ${rows.length}`,14,top+18,{size:14,color:C.muted});
    text(grid,'Страница',CW-278,top+18,{size:14,color:C.muted});
    pages.forEach(({id},i)=>referenceChoice(grid,String(i+1),CW-198+i*47,top+10,39,id===page.id,change(id)));
  });
  const instance=placeInstance(f,variants.get(pages[0].id),X,y);
  instance.name='Страницы справочника';
}

function buildReference() {
  const staff=referenceFrame('TEACHERS','Участники программы Центра ТОП-ИТ   ·   Неполный список преподавателей ИУ5');
  const people=referenceGrid(staff,227,[['Преподаватель',428],['Должность',708]],
    REF.teachers.map(t=>({cells:[t.name,t.position]})),42);
  people.x=X;
  const groups=referenceFrame('GROUPS','ЛКС МГТУ им. Н. Э. Баумана   ·   Московский кампус, ИУ5');
  const list=referenceGrid(groups,227,[['Группа',232],['Статус в ЛКС',352],['Недельная сетка',552]],
    REF.groups.map(group=>{
      const match=referenceGroups.find(([number])=>number===group);
      return {cells:[group,'Номер подтверждён',match?'Открыть расписание':'В снимке нет расписания'],
        to:match?referenceScreen(match[1]):null};
    }),58);
  list.x=X;
  note(groups,'Только открытые сведения','Состав групп, год поступления и учебные программы для этих номеров не подтверждены.',
    X,635,CW);
  for(const section of referenceSections()) {
    const {key,group}=section;
    if(!group) {
      const f=referenceFrame(key,'Учебный план приёма 2025, Москва   ·   ИУ5   ·   Семестры указаны по плану, часы по видам занятий');
      referencePageSet(f,section,227,
        [['Дисциплина',568],['Раздел',155],['Семестры',110],['Лекции',87],['Семинары',105],['Лабораторные',111]],
        r=>[r.discipline_name, r.category==='mandatory'?'Обязательная':
          r.category==='variable'?'Вариативная':'Выбор № '+r.elective_set,
          r.semesters.join(', '),r.lecture_hours,r.seminar_hours,r.lab_hours],44);
      continue;
    }
    const f=referenceFrame(key,'ЛКС МГТУ им. Н. Э. Баумана   ·   Недельная сетка, '+REF.schedule.period+
      '   ·   Обновление в '+REF.schedule.updated_at[group]);
    referenceGroups.forEach(([number,target],i)=>{
      referenceChoice(f,number,X+i*141,224,132,target===key,referenceScreen(target));
    });
    text(f,'ЧС — числитель, ЗН — знаменатель. В сетке показаны запланированные занятия.',
      X+303,232,{size:14,color:C.muted});
    referencePageSet(f,section,273,
      [['День',61],['Неделя',78],['Время',112],['Дисциплина',322],['Вид',116],['Место',208],['Преподаватели',239]],
      r=>[r.day,r.week,r.start+'–'+r.end,r.discipline_name,r.kind,[r.location,r.building],
        r.teachers.join(', ')||'Не указан'],67);
  }
}
