const C = {
  bg:'#F5F7F9', side:'#D9E5F0', selected:'#C7D9F0', white:'#FFFFFF', ink:'#131C30',
  body:'#33455D', muted:'#52657D', border:'#D6DFEA', subtle:'#EEF3F8', blue:'#235DE8',
  blueDark:'#1546B8', lightBlue:'#EAF2FF', green:'#126346', lightGreen:'#E9F7EE',
  red:'#A6222A', lightRed:'#FDEDEF', amber:'#7A4B04', lightAmber:'#FFF3DC',
};
const W = 1440, H = 800, SX = 240, X = 272, CW = 1136;
const SCREENS = new Map(), LINKS = [], COMPONENTS = new Map(), BINDINGS = [];
const byId = list => Object.fromEntries(list.map(item => [item.id, item]));
const teachers = byId(DATA.teachers), disciplines = byId(DATA.disciplines), courses = byId(DATA.courses);
const lessons = byId(DATA.lessons), students = byId([...DATA.students, DATA.newStudent]);
const demo = DATA.target, mainLesson = lessons[demo.lesson], mainCourse = courses[mainLesson.course];
const formatDate = date => date.split('-').reverse().join('.');
const labelCourse = course => disciplines[course.discipline].name;
const lessonInfo = lesson => `${formatDate(lesson.date)}  ·  ${lesson.room}`;
const gradeValue = (student, lesson) => DATA.results.find(x => x.student === student && x.lesson === lesson)?.grade;
const targetStudent = students[demo.student];
const scale = [2,3,4,5];
function metricSummary(lesson, grade) {
  const course = courses[lesson.course];
  const roster = DATA.students.filter(s => s.group === course.group);
  const results = roster.map(s => s.id === demo.student && lesson.id === demo.lesson ? grade : gradeValue(s.id, lesson.id));
  const marks = results.filter(g => scale.includes(g));
  const passed = marks.filter(g => g >= 3).length;
  const stats = {
    graded:`${marks.length} из ${roster.length}`,
    average:marks.length ? (marks.reduce((sum,g) => sum + g,0)/marks.length).toFixed(2).replace('.',',') : '—',
    pass:marks.length ? `${Math.round(passed/marks.length*100)}%` : '—',
    failed:String(marks.length - passed),
    pending:String(roster.length - marks.length),
    n2:String(marks.filter(g=>g===2).length), n3:String(marks.filter(g=>g===3).length),
    n4:String(marks.filter(g=>g===4).length), n5:String(marks.filter(g=>g===5).length),
  };
  stats.sheetTotals = `С оценкой ${stats.graded}    Средний балл ${stats.average}    Положительные ${stats.pass}`;
  return stats;
}
let font = {};
const DEFAULT = {
  hasGrade:false, hasChanges:false, showAddGrade:true, grade:'—', gradeStatus:'Ожидает оценки', showTargetFailed:false,
  studentAdded:false, email:DATA.newStudent.email, ...metricSummary(mainLesson),
};
const afterGrade = grade => ({
  hasGrade:true, hasChanges:true, showAddGrade:false, grade:String(grade), gradeStatus:grade === 2 ? 'Неудовлетворительно' : 'Оценка внесена',
  showTargetFailed:grade === 2, ...metricSummary(mainLesson, grade),
});
const bind = key => ({key});
const rgb = hex => ({r:parseInt(hex.slice(1,3),16)/255,g:parseInt(hex.slice(3,5),16)/255,b:parseInt(hex.slice(5,7),16)/255});
const paint = color => [{type:'SOLID',color:rgb(color)}];
function frame(parent, name, x, y, w, h, fill, options = {}) {
  const f = figma.createFrame();
  parent.appendChild(f);
  f.name = name; f.resize(w,h); f.x = x; f.y = y;
  f.clipsContent = false;
  f.fills = fill ? paint(fill) : [];
  if (options.border) f.strokes = paint(options.border);
  if (options.radius) f.cornerRadius = options.radius;
  return f;
}
function text(parent, value, x, y, options = {}) {
  const {size=15, weight='regular', color=C.ink, width, align='LEFT'} = options;
  const node = figma.createText();
  parent.appendChild(node);
  node.fontName = font[weight]; node.fontSize = size;
  node.lineHeight = {unit:'PIXELS',value:Math.ceil(size*1.35)};
  node.characters = typeof value === 'string' ? value : DEFAULT[value.key];
  node.name = typeof value === 'string' ? value.slice(0,75) : value.key;
  node.fills = paint(color);
  if (width) {
    node.resize(width,Math.ceil(size*1.35));
    node.textAutoResize = 'HEIGHT';
  }
  node.textAlignHorizontal = align;
  node.x=x; node.y=y;
  if (typeof value !== 'string') bindLayer(node,'characters',value.key);
  return node;
}
function bindLayer(node, property, key) {
  BINDINGS.push({node,property,key});
}
function layout(node, mode, gap=0, pad=0) {
  node.layoutMode = mode; node.itemSpacing = gap;
  node.paddingLeft = pad; node.paddingRight = pad; node.paddingTop = pad; node.paddingBottom = pad;
  node.primaryAxisSizingMode = 'AUTO'; node.counterAxisSizingMode = 'AUTO';
  return node;
}
const line = (p,x,y,w) => frame(p,'Разделитель',x,y,w,1,C.border);
const go = to => ({to});
const change = to => ({to, navigation:'CHANGE_TO'});
const openOverlay = to => ({to,navigation:'OVERLAY'});
const closeOverlay = {navigation:'CLOSE'};
function action(node, label, route) {
  if (!route || route===true) return node;
  LINKS.push({node,label,route:typeof route === 'string' ? go(route) : route});
  return node;
}
function icon(parent, name, x, y) {
  const source = COMPONENTS.get(name);
  if (!source) return;
  const instance = source.createInstance();
  parent.appendChild(instance); instance.x=x; instance.y=y;
}
function button(p, label, x, y, to, {kind='secondary', width, symbol}={}) {
  const h=38, w=width || Math.max(100, label.length*8.15 + (symbol ? 44 : 26));
  const box=frame(p,label,x,y,w,h);
  const source = COMPONENTS.get(kind);
  if (source && !symbol) {
    const instance=source.createInstance();
    box.appendChild(instance); instance.resize(w,h);
    const labelNode=instance.findOne(n=>n.type==='TEXT');
    labelNode.fontName=font.medium;
    labelNode.characters=label;
  } else {
    const fill=kind==='primary'?C.blue:kind==='disabled'?C.subtle:C.white;
    const shape=frame(box,'Фон',0,0,w,h,fill,{radius:7,border:kind==='primary'?C.blue:C.border});
    const t=text(shape,label,0,9,{weight:'medium',color:kind==='disabled'?C.muted:C.ink});
    t.x=(w-t.width-(symbol?22:0))/2+(symbol?22:0);
    if (symbol) icon(shape,symbol,t.x-23,11);
  }
  return action(box,label,to);
}
function chip(p,label,x,y,{tone='neutral',width}={}) {
  const colors = {neutral:[C.subtle,C.body],blue:[C.lightBlue,C.blueDark],green:[C.lightGreen,C.green],red:[C.lightRed,C.red],amber:[C.lightAmber,C.amber]};
  const [bg,ink] = colors[tone];
  const box=frame(p,'Метка',x,y,width || 160,28,bg,{radius:14});
  layout(box,'HORIZONTAL',0,0); box.paddingLeft=11; box.paddingRight=11;
  box.paddingTop=6; box.paddingBottom=6;
  if(width){ box.primaryAxisSizingMode='FIXED'; box.resize(width,28); }
  text(box,label,0,0,{size:12,weight:'medium',color:ink});
  return box;
}
function field(p,label,value,x,y,w,opts={}) {
  if (label) text(p,label,x,y,{size:13,weight:'semibold',color:C.body});
  const b=frame(p,label || 'Поле',x,y+(label?22:0),w,42,opts.disabled?C.subtle:C.white,{radius:7,border:opts.error?C.red:C.border});
  const tx=opts.icon?36:12;
  if(opts.icon) icon(b,opts.icon,12,13);
  text(b,value,tx,11,{size:14,color:opts.placeholder?C.muted:C.ink,width:w-tx-28});
  if(opts.drop) icon(b,'down',w-26,13);
  if(opts.error) text(p,opts.error,x,y+70,{size:13,color:C.red,width:w});
  return action(b,label || 'Поиск',opts.to);
}
function note(p,title,description,x,y,w,tone='blue') {
  const [bg,ink,sign] = tone==='green'?[C.lightGreen,C.green,'success']:tone==='amber'?[C.lightAmber,C.amber,'warning']:[C.lightBlue,C.blueDark,'info'];
  const f=frame(p,title,x,y,w,68,bg,{radius:9});
  icon(f,sign,14,16);
  text(f,title,40,11,{size:14,weight:'semibold',color:ink});
  text(f,description,40,34,{size:13,color:ink,width:w-58});
  return f;
}
function panel(p,title,desc,x,y,w,h,to) {
  const f=frame(p,title,x,y,w,h,C.white,{radius:12,border:C.border});
  text(f,title,18,16,{size:17,weight:'semibold',width:w-62});
  if(desc)text(f,desc,18,44,{size:14,color:C.muted,width:w-36});
  if(to) icon(f,'right',w-34,20);
  return action(f,title,to);
}
function table(p,{x=X,y=205,w=CW,headers,widths,rows,empty,sort,desc=false,projection=false}) {
  const rowH=47, headerH=43, footerH=42;
  const rowsHeight=empty?140:rows.length*rowH;
  const t=frame(p,'Список',x,y,w,headerH+rowsHeight+footerH,projection?null:C.white,{radius:10,border:C.border});
  t.clipsContent=true;
  const head=frame(t,'Заголовки столбцов',0,0,w,headerH,C.subtle);
  let offset=0;
  headers.forEach((value,i)=>{
    const cell=frame(head,value,offset,0,widths[i],headerH);
    if(i===0&&sort){
      text(cell,value,14,11,{size:13,weight:'semibold',color:C.blueDark});
      icon(cell,desc?'sortDown':'sortUp',value.length*8+23,12);
      action(cell,'Поменять сортировку',sort);
    } else text(cell,value,14,12,{size:13,weight:'semibold',color:C.body});
    offset+=widths[i];
  });
  if(empty) {
    if(projection)frame(t,'Фон пустого списка',0,headerH,w,rowsHeight,C.white);
    text(t,'Ничего не найдено',18,81,{size:20,weight:'semibold',width:w-36,align:'CENTER'});
    text(t,empty,18,115,{size:14,color:C.muted,width:w-36,align:'CENTER'});
  }
  rows.forEach((row,i)=>{
    const fill=row.highlight?C.lightBlue:C.white;
    const r=frame(t,`Строка ${i+1}`,0,headerH+i*rowH,w,rowH,row.projectGrade?null:fill);
    if(row.projectGrade) {
      const split=widths.slice(0,4).reduce((a,b)=>a+b,0);
      frame(r,'Данные результата',0,0,split,rowH,fill);
    }
    line(r,0,0,w);
    let dx=0;
    for (const [j,value] of row.cells.entries()) {
      if(row.projectGrade&&j>=4)continue;
      if(value && value.tone) chip(r,value.label,dx+14,9,{tone:value.tone});
      else text(r,typeof value==='number'?String(value):value,dx+14,13,{size:14,weight:j===0?'medium':'regular',color:j===0&&row.to?C.blueDark:C.body,width:widths[j]-20});
      dx+=widths[j];
    }
    if(row.to)icon(r,'right',w-33,15);
    action(r,row.label || (typeof row.cells[0]==='string'?row.cells[0]:'Открыть карточку'),row.to);
  });
  const footer=headerH+rowsHeight;
  if(projection)frame(t,'Фон подвала',0,footer,w,footerH,C.white);
  line(t,0,footer,w); text(t,`Найдено: ${rows.length}`,14,footer+11,{size:13,color:C.muted});
  return t;
}
function menu(p,label,x,y,w,options) {
  const f=frame(p,label,x,y,w,8+options.length*39,C.white,{radius:8,border:C.border});
  f.effects=[{type:'DROP_SHADOW',color:{r:0.11,g:0.18,b:0.32,a:0.16},offset:{x:0,y:6},radius:16,spread:0,visible:true,blendMode:'NORMAL'}];
  options.forEach(([name,to,selected],i)=>{
    const item=frame(f,name,4,4+39*i,w-8,39,selected?C.lightBlue:C.white,{radius:5});
    text(item,name,10,10,{size:14,color:selected?C.blueDark:C.ink});
    if(selected) icon(item,'success',w-36,11);
    action(item,name,to);
  });
  return f;
}
const roleNames = {t:'Преподаватель',s:'Сотрудник кафедры',a:'Вход'};
const nav = {
  t:[['Главная','T-HOME','home'],['Мои дисциплины','T-DISC','file'],['Мои группы','T-GROUPS','grid'],['Занятия','T-LESSONS','history'],['Результаты контроля','T-RESULTS','success']],
  s:[['Главная','S-HOME','home'],['Студенты','S-STUDENTS','grid'],['Учебные группы','S-GROUPS','grid'],['Преподаватели','S-TEACHERS','info'],['Дисциплины','S-DISC','file'],['Занятия','S-LESSONS','history'],['Результаты контроля','R-ALL','success'],['Успеваемость','A-MAIN','history'],['Ведомости','D-LIST','file'],['Справочник кафедры','S-REF-TEACHERS','info']],
};
let screenPage;
const layoutGroups=new Map();
const sidebarMasters=new Map();
function shell(role) {
  if(sidebarMasters.has(role))return sidebarMasters.get(role);
  const side=figma.createComponent(); screenPage.appendChild(side);
  side.name=`Навигация / ${roleNames[role]}`;
  side.resize(SX,H); side.x=-420; side.y=role==='t'?0:920;
  side.fills=paint(C.side);
  tag(side,`NAV-${role.toUpperCase()}`,'Навигация',role,'Боковая панель','component');
  brand(side,20,22); line(side,16,92,208);
  text(side,role==='t'?'ПРЕПОДАВАНИЕ':'УЧЕБНАЯ ЧАСТЬ',20,112,{size:11,weight:'semibold',color:C.muted});
  const props={};
  nav[role].forEach(([name,to,glyph],i)=>{
    const row=frame(side,name,12,142+i*44,216,40);
    const marker=frame(row,'Текущий раздел',0,0,216,40,C.selected,{radius:7});
    const key=side.addComponentProperty(name,'BOOLEAN',false);
    marker.componentPropertyReferences={visible:key}; props[name]=key;
    icon(row,glyph,12,12);
    text(row,name,39,9,{size:15,weight:'medium'});
    action(row,name,to);
  });
  line(side,16,695,208);
  text(side,role==='t'?'Алексей Громов · демо':'Ольга Синицына · демо',20,714,{size:14,weight:'semibold'});
  text(side,roleNames[role],20,736,{size:12,color:C.muted});
  const result={side,props}; sidebarMasters.set(role,result);
  return result;
}
function tag(node,id,title,role,section,kind='screen') {
  node.setPluginData('screen',JSON.stringify({id,title,role:roleNames[role]||role,section,kind}));
  return node;
}
function make(id,title,role,section,sub='',back) {
  const order=['a','t','s'];
  const index=layoutGroups.get(role)||0; layoutGroups.set(role,index+1);
  const x=(index%6)*1512;
  const y=order.indexOf(role)*4000+Math.floor(index/6)*880;
  const f=frame(screenPage,`АИС / ${id} · ${title}`,x,y,W,H,C.bg);
  f.clipsContent=true; tag(f,id,title,role,section); SCREENS.set(id,f);
  if(role==='a') return f;
  const {side,props}=shell(role);
  const sidebar=side.createInstance(); f.appendChild(sidebar); sidebar.name='Боковая панель';
  sidebar.x=sidebar.y=0;
  if(props[section])sidebar.setProperties({[props[section]]:true});
  const header=frame(f,'Верхняя панель',SX,0,W-SX,62,C.white);
  line(header,0,61,W-SX);
  text(header,section,32,21,{size:14,weight:'medium',color:C.body});
  if(!id.startsWith('S-REF-'))chip(header,'Учебный сценарий · демонстрационные данные',450,17,{tone:'amber'});
  const roleTag=chip(header,roleNames[role],884,17,{tone:'blue'});
  roleTag.x=1040-roleTag.width;
  const exit=exitMaster();
  const exitInstance=exit.createInstance(); header.appendChild(exitInstance); exitInstance.x=1060; exitInstance.y=12;
  if(back) {
    const b=frame(f,'Назад',X,78,Math.max(98,back[0].length*8+28),25);
    icon(b,'left',0,4); text(b,back[0],22,2,{size:13,weight:'medium',color:C.blueDark});
    action(b,back[0],back[1]);
  }
  text(f,title,X,back?110:94,{size:30,weight:'semibold',width:952});
  if(sub)text(f,sub,X,back?155:140,{size:15,color:C.muted,width:1040});
  return f;
}
let exitComponent;
function exitMaster() {
  if(exitComponent)return exitComponent;
  const c=figma.createComponent(); screenPage.appendChild(c);
  c.name='Выход из роли'; c.x=-420; c.y=1850; c.resize(108,38); c.fills=[];
  tag(c,'NAV-EXIT','Выход','Общий','Шапка','component');
  button(c,'Выйти',0,0,'LOGIN',{width:108});
  exitComponent=c;
  return c;
}
function brand(p,x,y) {
  const box=frame(p,'Кафедра ИУ5',x,y,42,42,C.blue,{radius:10});
  text(box,'5',0,4,{size:25,weight:'semibold',color:C.white,width:42,align:'CENTER'});
  text(p,'Кафедра ИУ5',x+52,y+1,{size:17,weight:'semibold'});
  text(p,'Учёт учебного процесса',x+52,y+24,{size:12,color:C.muted});
}
let modalShield;
function modal(f,title,description,w=570,h=450,cancel) {
  placeInstance(f,modalShield,0,0);
  const p=frame(f,title,(W-w)/2,(H-h)/2,w,h,C.white,{radius:15,border:C.border});
  p.effects=[{type:'DROP_SHADOW',color:{r:.07,g:.12,b:.24,a:.24},offset:{x:0,y:15},radius:30,spread:0,visible:true,blendMode:'NORMAL'}];
  text(p,title,24,21,{size:23,weight:'semibold',width:w-48});
  text(p,description,24,58,{size:14,color:C.muted,width:w-48});
  line(p,0,h-67,w);
  if(cancel)button(p,'Отмена',w-278,h-56,cancel,{width:95});
  return p;
}
const detailLinks=new Map();
function detail(f, rows, {x=X,y=191,w=725,title='Сведения'}={}) {
  const p=panel(f,title,'',x,y,w,60+rows.length*43);
  rows.forEach(([label,value,to],i)=>{
    const dy=53+i*43;
    line(p,18,dy,w-36);
    text(p,label,19,dy+11,{size:14,color:C.muted,width:210});
    if(to) {
      const key=`${to}:${w}`;
      if(!detailLinks.has(key)) {
        const master=makeComponent(`Связь / ${value}`,w-249,39,`DETAIL-${detailLinks.size+1}`);
        text(master,value,0,8,{size:14,weight:'medium',color:C.blueDark,width:w-278});
        icon(master,'right',w-276,11);
        action(master,value,to);
        detailLinks.set(key,master);
      }
      placeInstance(p,detailLinks.get(key),234,dy+2);
    } else {
      const cell=frame(p,label,234,dy+2,w-249,39);
      text(cell,value,0,8,{size:14,weight:'medium',width:w-278});
    }
  });
  return p;
}
