const roster = group => DATA.students.filter(s=>s.group===group);
const groupCode = group => group===mainCourse.group?'34':'35';
const teacherPrefix = role => role==='t'?'T':'S';
const lessonCard = (role, lesson) => `${teacherPrefix(role)}-LESSON-${lesson.id.toUpperCase()}`;
const studentCard = (role, student) => `${teacherPrefix(role)}-PERSON-${student.id.toUpperCase()}`;
const groupCard = (role, group) => `${teacherPrefix(role)}-GROUP-${groupCode(group)}`;
const disciplineCard = (role, course) => `${teacherPrefix(role)}-SUBJECT-${course.discipline.toUpperCase()}`;
const groupRoute = groupCard;
const resultCard = (role, student, lesson) => `${teacherPrefix(role)}-GRADE-${student.id.toUpperCase()}-${lesson.id.toUpperCase()}`;
const nameOrder = (a,b) => a.name.localeCompare(b.name,'ru');
const controlSection = 'Результаты контроля';
const numericStatus = grade => grade===2?'Неудовлетворительно':'Оценка внесена';
function resultCells(student, lesson, general=false) {
  const course=courses[lesson.course];
  const dynamic=student.id===demo.student&&lesson.id===demo.lesson;
  const grade=gradeValue(student.id,lesson.id);
  return [student.name, ...(general?[course.group,labelCourse(course)]:[]),formatDate(lesson.date),dynamic?bind('grade'):(grade || '—'),dynamic?bind('gradeStatus'):numericStatus(grade)];
}
function loginScreens() {
  for (const id of ['LOGIN','RESTART']) {
    const f=make(id,'Вход','a','Вход');
    const left=frame(f,'Вход в систему',0,0,554,H,C.side);
    brand(left,63,54);
    text(left,'Учёт учебного\nпроцесса ИУ5',63,240,{size:47,weight:'semibold',width:425});
    text(left,'МГТУ им. Н. Э. Баумана',65,391,{size:18,color:C.body});
    const lineY=502;
    line(left,64,lineY,426);
    text(left,'Учебный сценарий',64,lineY+25,{size:17,weight:'semibold'});
    text(left,'Участники, занятия и оценки вымышлены. Открытые сведения доступны сотруднику в разделе «Справочник кафедры».',64,lineY+59,{size:15,color:C.body,width:404});
    text(f,'Войти в систему',645,147,{size:39,weight:'semibold'});
    text(f,'Выберите роль для демонстрации.',647,210,{size:16,color:C.body});
    const cards=[['Преподаватель','Алексей Громов','Дисциплины, занятия и оценивание своих групп','T-HOME'],['Сотрудник кафедры','Ольга Синицына','Учебные группы, успеваемость и ведомости','S-HOME']];
    cards.forEach(([role,name,desc,id],i)=>{
      const p=panel(f,role,desc,647,269+i*124,654,103,id);
      text(p,name,18,68,{size:13,weight:'medium',color:C.blueDark});
    });
    if(id==='LOGIN') button(f,'Начать заново',647,535,{to:'RESTART',reset:true},{width:174});
    else note(f,'Демонстрация начата заново','Выберите роль, чтобы открыть исходные данные.',647,535,654,'green');
  }
}
function homeScreens() {
  const t=make('T-HOME','Рабочий стол','t','Главная','Осенний семестр 2026/2027 учебного года');
  const p=panel(t,'Ближайший контроль',null,X,193,CW,155);
  chip(p,mainLesson.controlType,20,52,{tone:'blue'});
  text(p,`${labelCourse(mainCourse)} / ${mainLesson.topic}`,20,89,{size:19,weight:'semibold'});
  text(p,`${mainCourse.group}  ·  ${lessonInfo(mainLesson)}`,20,119,{size:14,color:C.muted});
  button(p,'Открыть контроль',CW-222,67,lessonCard('t',mainLesson),{kind:'primary',width:195});
  for(const [i,[title,desc,to]] of [['Мои дисциплины','Курс и преподавательская нагрузка','T-DISC'],['Мои группы','Состав групп и карточки студентов','T-GROUPS'],['Результаты контроля','Оценки по контрольной работе','T-RESULTS']].entries()) panel(t,title,desc,X+i*384,371,368,106,to);
  const s=make('S-HOME','Рабочий стол','s','Главная','Осенний семестр 2026/2027 учебного года');
  panel(s,'Результаты контроля','Просмотр оценок, поиск по студентам и отборам',X,192,552,106,'R-ALL');
  panel(s,'Успеваемость','Оценки и студенты, которым нужна поддержка',X+572,192,564,106,'A-MAIN');
  panel(s,'Студенты','Состав групп и редактирование карточек студентов',X,318,552,106,'S-STUDENTS');
  panel(s,'Ведомости','Просмотр и сохранение оформленного документа',X+572,318,564,106,'D-LIST');
  panel(s,'Справочник кафедры','Открытые сведения ИУ5   ·   Преподаватели, дисциплины, группы и расписание',X,576,CW,106,'S-REF-TEACHERS');
  const current=panel(s,'Контрольная работа по моделям данных','Ключи и нормализация / ИУ5-34Б / 07.12.2026',X,449,CW,104,'A-MAIN');
  text(current,bind('graded'),CW-209,48,{size:22,weight:'semibold',color:C.blueDark});
  text(current,'студентов с оценкой',CW-209,76,{size:12,color:C.muted});
}
function directories(role) {
  const pre=teacherPrefix(role), own=role==='t';
  const visibleCourses=DATA.courses.filter(c=>!own||c.teacher===mainCourse.teacher);
  const visibleGroups=DATA.groups.filter(g=>visibleCourses.some(c=>c.group===g.number));
  const title=own?'Мои дисциплины':'Дисциплины';
  const d=make(`${pre}-DISC`,title,role,title,'Осенний семестр · 2026/2027');
  if(!own)button(d,'Учебный план ИУ5',X+CW-222,97,'S-REF-DISC',{width:222});
  table(d,{headers:['Дисциплина','Группа','Преподаватель','Семестр'],widths:[330,165,350,240],rows:visibleCourses.map(c=>({cells:[labelCourse(c),c.group,teachers[c.teacher].name,String(c.semester)],to:disciplineCard(role,c)}))});
  const groupsTitle=own?'Мои группы':'Учебные группы';
  const g=make(`${pre}-GROUPS`,groupsTitle,role,groupsTitle,'Выберите группу для просмотра состава');
  if(!own)button(g,'Группы в ЛКС',X+CW-222,97,'S-REF-GROUPS',{width:222});
  table(g,{headers:['Группа','Год поступления','Дисциплина'],widths:[210,220,650],rows:visibleGroups.map(g=>({cells:[g.number,String(g.admissionYear),labelCourse(visibleCourses.find(c=>c.group===g.number))],to:groupRoute(role,g.number)}))});
  const l=make(`${pre}-LESSONS`,'Занятия',role,'Занятия','Декабрь 2026');
  if(!own)button(l,'Расписание ЛКС',X+CW-222,97,'S-REF-SCHEDULE',{width:222});
  table(l,{headers:['Тема занятия','Дисциплина','Группа','Дата'],widths:[325,300,165,300],rows:Object.values(lessons).filter(l=>visibleCourses.includes(courses[l.course])).map(l=>({cells:[l.topic,labelCourse(courses[l.course]),courses[l.course].group,formatDate(l.date)],to:lessonCard(role,l)}))});
  for(const c of visibleCourses) {
    const l=Object.values(lessons).find(item=>item.course===c.id);
    const sd=make(disciplineCard(role,c),labelCourse(c),role,title,`${DATA.academicYear} учебный год`,[title,`${pre}-DISC`]);
    detail(sd,[['Учебная группа',c.group,groupRoute(role,c.group)],['Преподаватель',teachers[c.teacher].name,own?null:`S-TEACHER-${c.teacher.toUpperCase()}`],['Семестр',String(c.semester)],['Занятие',l.topic,lessonCard(role,l)]]);
    const lst=make(lessonCard(role,l),l.topic,role,'Занятия',`${labelCourse(c)} / ${c.group}`,['Занятия',`${pre}-LESSONS`]);
    detail(lst,[['Дата',formatDate(l.date)],['Вид занятия',l.kind.charAt(0).toUpperCase()+l.kind.slice(1)],['Аудитория',l.room],['Дисциплина',labelCourse(c),disciplineCard(role,c)],['Учебная группа',c.group,groupRoute(role,c.group)],['Вид контроля',l.controlType]]);
    const side=panel(lst,'Результаты контроля',own?'Откройте список студентов, чтобы внести оценку.':'В общем списке выберите группу и дисциплину.',X+750,191,386,152);
    button(side,own?'Открыть результаты':'Все результаты контроля',18,96,own?'T-RESULTS':'R-ALL',{kind:'primary',width:own?203:226});
  }
  for(const g of visibleGroups) {
    const c=visibleCourses.find(c=>c.group===g.number);
    const f=make(groupCard(role,g.number),g.number,role,groupsTitle,`Год поступления: ${g.admissionYear}`,[groupsTitle,`${pre}-GROUPS`]);
    const tableGroup=(parent,added)=>{
      const list=[...roster(g.number),...(added?[DATA.newStudent]:[])].sort(nameOrder);
      table(parent,{y:245,w:725,headers:['Студент','Группа'],widths:[507,176],rows:list.map(s=>({cells:[s.name,s.group],to:studentCard(role,s)}))});
    };
    if(!own&&g.number===DATA.newStudent.group) {
      const lists=[false,true].map(added=>{
        const master=makeComponent(`Состав ИУ5-35Б · ${added?'после добавления':'исходный'}`,725,226,`TABLE-GROUP-${Number(added)}`);
        const list=[...roster(g.number),...(added?[DATA.newStudent]:[])].sort(nameOrder);
        table(master,{x:0,y:0,w:725,headers:['Студент','Группа'],widths:[507,176],rows:list.map(s=>({cells:[s.name,s.group],to:studentCard(role,s)}))});
        return master;
      });
      registerStudentProjection('S-GROUP-35',(parent,model)=>{
        placeInstance(parent,lists[Number(model.added)],X,245);
      });
    } else tableGroup(f,false);
    text(f,'Состав группы',X,203,{size:19,weight:'semibold'});
    panel(f,labelCourse(c),'Дисциплина этой группы',X+750,191,386,100,disciplineCard(role,c));
    if(!own)panel(f,'Успеваемость группы','Сводные показатели по контролю',X+750,307,386,100,g.number===mainCourse.group?'A-MAIN':'A-OTHER');
  }
  const people=DATA.students.filter(s=>!own||visibleGroups.some(g=>s.group===g.number));
  if(!own)people.push(DATA.newStudent);
  for(const person of people) {
    const c=visibleCourses.find(c=>c.group===person.group), l=Object.values(lessons).find(l=>l.course===c.id);
    const newPerson=person.id===DATA.newStudent.id;
    {
      const f=make(studentCard(role,person),person.name,role,own?groupsTitle:'Студенты',`Учебная группа ${person.group}`,own?['Состав группы',groupRoute(role,person.group)]:['Студенты','S-STUDENTS']);
      const info=[['Учебная группа',person.group,groupRoute(role,person.group)],['Дисциплина',labelCourse(c),disciplineCard(role,c)]];
      if(newPerson)info.push(['Дата рождения',formatDate(person.birthDate)],['Электронная почта',bind('email')]);
      const y=191;
      detail(f,info,{y});
      const res=panel(f,'Результаты контроля',newPerson?'Результатов контроля пока нет.':`${l.controlType} / ${formatDate(l.date)}`,X+750,y,386,newPerson?96:138);
      if(!newPerson)button(res,'Открыть результат',18,81,resultCard(role,person,l),{width:184});
    }
  }
  if(own)return;
  const tl=make('S-TEACHERS','Преподаватели','s','Преподаватели','Преподаватели кафедры ИУ5 в демонстрационной выборке');
  button(tl,'Справочник ТОП-ИТ',X+CW-222,97,'S-REF-TEACHERS',{width:222});
  table(tl,{headers:['Преподаватель','Должность','Дисциплина'],widths:[360,350,400],rows:DATA.teachers.map(t=>({cells:[t.name,t.position,labelCourse(visibleCourses.find(c=>c.teacher===t.id))],to:`S-TEACHER-${t.id.toUpperCase()}`}))});
  for(const t of DATA.teachers) {
    const c=visibleCourses.find(c=>c.teacher===t.id);
    const l=Object.values(lessons).find(l=>l.course===c.id);
    const f=make(`S-TEACHER-${t.id.toUpperCase()}`,t.name,'s','Преподаватели',t.position,['Преподаватели','S-TEACHERS']);
    detail(f,[['Должность',t.position],['Дисциплина',labelCourse(c),disciplineCard('s',c)],['Учебная группа',c.group,groupRoute('s',c.group)],['Занятие',l.topic,lessonCard('s',l)]]);
  }
}
const PAGE='АИС ИУ5 · Сценарии';
const LIBRARY='Компоненты ЛР 3.1';
const icons={search:'3:11',close:'3:23',down:'3:33',left:'3:43',right:'3:48',sortUp:'3:60',sortDown:'3:66',grid:'3:112',home:'3:118',file:'3:133',history:'3:139',warning:'3:146',success:'3:152',info:'3:159'};
const screenId = node => JSON.parse(node.getPluginData('screen')).id;
async function loadTypography() {
  const inter={regular:{family:'Inter',style:'Regular'},medium:{family:'Inter',style:'Medium'},semibold:{family:'Inter',style:'Semi Bold'}};
  await Promise.all(Object.values(inter).map(f=>figma.loadFontAsync(f)));
  font=inter;
}
function analytics() {
  const keys=['A-MAIN','A-OTHER','A-EMPTY','A-ATTENTION','A-ATTENTION-OTHER'];
  for(const id of keys) {
    const isOther=id.endsWith('OTHER'), isEmpty=id==='A-EMPTY', isDetails=id.startsWith('A-ATTENTION');
    const l=isOther?lessons.functions:mainLesson, c=courses[l.course];
    const stats=metricSummary(l);
    const v=key=>isOther?stats[key]:bind(key);
    const f=make(id,isDetails?'Результаты, требующие внимания':'Успеваемость','s','Успеваемость','Сводка по пятибалльному контролю',isDetails?['Успеваемость',isOther?'A-OTHER':'A-MAIN']:null);
    if(isDetails) {
      const p=panel(f,`${c.group} / ${labelCourse(c)}`,`${l.controlType} / ${formatDate(l.date)}`,X,191,CW,92);
      if(isOther) {
        note(f,'Неудовлетворительных оценок нет','В выборке все выставленные оценки положительные.',X,304,CW,'green');
      } else {
        const attentionRows=[targetStudent,students.morozova].map(s=>{
          const master=makeComponent(`Поддержка / ${s.name}`,CW,96,`ATTENTION-${s.id.toUpperCase()}`);
          panel(master,s.name,'Оценка 2 · неудовлетворительно',0,0,CW,96,resultCard('s',s,l));
          return master;
        });
        registerGradeProjection(id,(parent,model)=>{
          if(model.grade===2)placeInstance(parent,attentionRows[0],X,303);
          placeInstance(parent,attentionRows[1],X,model.grade===2?416:303);
        });
        text(p,bind('failed'),CW-192,29,{size:24,weight:'semibold',color:C.red});
        text(p,'оценки «2»',CW-192,59,{size:13,color:C.muted});
      }
      continue;
    }
    const filters=frame(f,'Условия анализа',X,180,CW,94,C.white,{radius:10,border:C.border});
    text(filters,'Период',17,12,{size:13,weight:'semibold',color:C.body});
    button(filters,'Декабрь 2026',17,35,isEmpty?'A-MAIN':null,{kind:isEmpty?'secondary':'primary',width:134});
    button(filters,'Ноябрь 2026',162,35,isEmpty?null:'A-EMPTY',{kind:isEmpty?'primary':'secondary',width:134});
    text(filters,'Группа и дисциплина',327,12,{size:13,weight:'semibold',color:C.body});
    button(filters,`${mainCourse.group} / ${labelCourse(mainCourse)}`,327,35,isOther?'A-MAIN':null,{kind:isEmpty?'disabled':isOther?'secondary':'primary',width:260});
    const other=courses[lessons.functions.course];
    button(filters,`${other.group} / ${labelCourse(other)}`,599,35,isOther||isEmpty?null:'A-OTHER',{kind:isEmpty?'disabled':isOther?'primary':'secondary',width:340});
    if(isEmpty) {
      note(f,'За выбранный период результатов нет','В ноябре нет контрольных работ в обеих группах. Выберите декабрь 2026.',X,300,CW);
    } else {
      const metric=[['С оценкой','graded',C.blueDark],['Средний балл','average',C.ink],['Положительные','pass',C.green],['Оценки «2»','failed',C.red]];
      metric.forEach(([label,key,color],i)=>{
        const p=frame(f,label,X+287*i,298,275,111,C.white,{radius:10,border:C.border});
        text(p,label,17,13,{size:14,color:C.body});
        text(p,v(key),17,43,{size:34,weight:'semibold',color});
      });
      const p=panel(f,'Распределение оценок',`${l.controlType} / ${formatDate(l.date)}`,X,430,681,244);
      scale.forEach((g,i)=>{
        const box=frame(p,`Оценка ${g}`,17+i*165,83,151,87,g===2?C.lightRed:C.subtle,{radius:8});
        text(box,`Оценка ${g}`,13,11,{size:13,color:g===2?C.red:C.body});
        text(box,v(`n${g}`),13,34,{size:27,weight:'semibold',color:g===2?C.red:C.ink});
      });
      text(p,'Без оценки',17,192,{size:13,color:C.muted});
      text(p,v('pending'),111,192,{size:13,weight:'semibold',color:C.body});
      const attention=panel(f,'Кому нужна поддержка','Студенты с оценкой «2» по выбранному контролю.',X+700,430,436,134);
      button(attention,'Открыть список',18,81,isOther?'A-ATTENTION-OTHER':'A-ATTENTION',{width:158});
      button(f,'Открыть ведомость',X+700,580,isOther?'D-OTHER':'D-MAIN',{kind:'primary',width:200});
    }
  }
}
function buildDocumentFilters() {
  const headers=['Дисциплина','Группа','Вид контроля','Дата'];
  const rows=Object.values(lessons).map(l=>{
    const c=courses[l.course];
    return {cells:[labelCourse(c),c.group,l.controlType,formatDate(l.date)],to:l.id===demo.lesson?'D-MAIN':'D-OTHER'};
  });
  const choices=headers.map((_,i)=>['Все',...new Set(rows.map(row=>row.cells[i]))]);
  const id=values=>'DF-'+values.join('-');
  const models=choices.reduce((states,options)=>states.flatMap(state=>
    options.map((_,i)=>[...state,i])),[[]]).map(values=>({
      values,id:id(values),label:headers.map((title,i)=>title+'='+values[i]).join(', ')
    }));
  const initial=models[0].id;
  const variants=buildSet('Фильтры ведомостей',models,CW,440,(root,{values})=>{
    const bar=frame(root,'Фильтры',0,0,CW,181,C.white,{radius:10,border:C.border});
    const widths=[[71,148,240],[71,116,116],[71,193,272],[71,120,120]];
    headers.forEach((title,i)=>{
      let x=i%2?591:16;
      const y=i<2?13:94;
      text(bar,title,x,y,{size:13,weight:'semibold',color:C.body});
      choices[i].forEach((value,j)=>{
        const next=values.slice();
        next[i]=j;
        const selected=values[i]===j, width=widths[i][j];
        button(bar,value,x,y+24,selected?null:change(id(next)),{width,kind:selected?'primary':'secondary'});
        x+=width+8;
      });
    });
    const active=values.some(Boolean);
    button(bar,'Сбросить',997,118,active?change(initial):null,{width:123,kind:active?'secondary':'disabled'});
    const visible=rows.filter(row=>values.every((v,i)=>!v||row.cells[i]===choices[i][v]));
    table(root,{x:0,y:197,headers,widths:[310,150,355,275],rows:visible,
      empty:visible.length?null:'Измените условия или сбросьте фильтры.'});
  });
  return variants.get(initial);
}

function documents() {
  const l=make('D-LIST','Ведомости','s','Ведомости','Осенний семестр · 2026/2027');
  placeInstance(l,buildDocumentFilters(),X,193);
  for(const lesson of Object.values(lessons)) {
    const main=lesson.id===demo.lesson, prefix=main?'D-MAIN':'D-OTHER';
    docView(prefix,lesson);
  }
  function docView(id,l) {
    const main=l.id===demo.lesson,c=courses[l.course];
    const f=make(id,'Ведомость успеваемости','s','Ведомости',`${c.group} / ${labelCourse(c)}`,['Все ведомости','D-LIST']);
    const p=frame(f,'Документ',X,193,835,549,C.white,{radius:4,border:C.border});
    text(p,'МГТУ им. Н. Э. Баумана',32,24,{size:13,weight:'semibold',color:C.body});
    text(p,'Кафедра ИУ5 «Системы обработки информации и управления»',32,43,{size:13,color:C.body});
    line(p,32,73,771);
    chip(p,'Демонстрационная ведомость',552,28,{tone:'amber'});
    text(p,'Ведомость успеваемости',32,92,{size:25,weight:'semibold'});
    text(p,`${labelCourse(c)}  ·  ${c.group}  ·  ${DATA.academicYear} учебный год`,32,132,{size:15,weight:'medium'});
    text(p,`${l.controlType} «${l.topic}»  ·  ${formatDate(l.date)}`,32,158,{size:14,color:C.body});
    text(p,`Преподаватель  ${teachers[c.teacher].name}`,32,181,{size:14,color:C.body});
    const header=frame(p,'Шапка ведомости',32,218,771,32,C.subtle);
    for(const [value,x] of [['№',12],['Студент',55],['Оценка',510],['Дата контроля',614]])text(header,value,x,8,{size:13,weight:'semibold'});
    roster(c.group).sort(nameOrder).forEach((s,i)=>{
      const y=250+i*39;
      line(p,32,y,771);
      const grade=s.id===demo.student?bind('grade'):String(gradeValue(s.id,l.id)||'—');
      for(const [value,x] of [[String(i+1),44],[s.name,87],[grade,542],[formatDate(l.date),646]])text(p,value,x,y+10,{size:14});
    });
    line(p,32,455,771);
    text(p,main?bind('sheetTotals'):metricSummary(l).sheetTotals,32,472,{size:14,weight:'semibold',width:771});
    text(p,'Демонстрационные учебные данные',32,506,{size:12,color:C.muted});
    const side=panel(f,'Параметры документа','Готовая ведомость по выбранному контролю.',X+857,193,279,153);
    chip(side,'PDF',18,87,{tone:'blue'});
    button(side,'Сохранить',92,84,openOverlay('O-PDF'),{kind:'primary',width:168});
    return f;
  }
}

function teacherResults() {
  const t=make('T-RESULTS','Результаты контроля','t',controlSection,`${labelCourse(mainCourse)} / ${mainCourse.group} / ${mainLesson.controlType}`,['Занятие',lessonCard('t',mainLesson)]);
  table(t,{y:195,headers:['Студент','Дата контроля','Оценка','Состояние'],widths:[424,200,116,350],
    rows:roster(mainCourse.group).sort(nameOrder).map(s=>({cells:resultCells(s,mainLesson),highlight:s.id===demo.student,to:resultCard('t',s,mainLesson)}))});
  for(const role of ['t','s']) {
    for(const l of Object.values(lessons).filter(l=>role==='s'||l.id===demo.lesson)) {
      for(const s of roster(courses[l.course].group)) makeGradeCard(resultCard(role,s,l),role,s,l);
    }
  }
}
function makeGradeCard(id,role,s,l) {
  const c=courses[l.course], dynamic=s.id===demo.student&&l.id===demo.lesson;
  const f=make(id,s.name,role,controlSection,`${l.controlType} / ${l.topic}`,['Результаты контроля',role==='t'?'T-RESULTS':'R-ALL']);
  detail(f,[['Студент',s.name,studentCard(role,s)],['Учебная группа',s.group,groupRoute(role,s.group)],['Дисциплина',labelCourse(c),disciplineCard(role,c)],['Дата контроля',formatDate(l.date)],['Занятие',l.topic,lessonCard(role,l)]]);
  const box=panel(f,'Оценка',null,X+750,191,386,184);
  const grade=gradeValue(s.id,l.id);
  text(box,dynamic?bind('grade'):String(grade),18,52,{size:43,weight:'semibold',color:C.blueDark});
  text(box,dynamic?bind('gradeStatus'):numericStatus(grade),91,74,{size:15,color:C.body,width:275});
  if(role==='s')button(box,'Смотреть успеваемость',18,129,dynamic||l.id===demo.lesson?'A-MAIN':'A-OTHER',{width:230});
  if(role==='t'&&dynamic)registerGradeProjection(id,gradeEditor);
}
const gradeState = (grade, mode='view', selection=0) => `G-${grade}-${mode}-${selection}`.toUpperCase();
function gradeEditor(tile,{grade,mode,selection,success}) {
  const edit=grade>0, saved=gradeState(grade);
  button(tile,edit?'Исправить оценку':'Внести оценку',X+768,320,change(gradeState(grade,'form')),{kind:'primary',width:edit?190:172});
  if(success)note(tile,success==='edit'?'Оценка исправлена':'Оценка сохранена','Результат появился в списке и доступен сотруднику кафедры.',X,488,CW,'green');
  if(mode==='view')return;
  const p=modal(tile,edit?'Исправление результата':'Внесение результата',targetStudent.name,595,455,change(saved));
  field(p,'Вид контроля',mainLesson.controlType,24,106,276,{disabled:true});
  field(p,'Дата контроля',formatDate(mainLesson.date),319,106,252,{disabled:true});
  const shown=selection||grade;
  field(p,'Оценка *',shown?String(shown):'Выберите оценку',24,198,276,{
    drop:true,to:change(gradeState(grade,mode==='menu'?'form':'menu')),placeholder:!shown,
    error:mode==='error'?`Для демонстрации выберите ${demo.defenseGrade} или ${demo.correctedGrade}.`:null,
  });
  const result=!shown?gradeState(0,'error'):shown===grade?saved:gradeState(shown,edit?'corrected':'entered');
  button(p,'Сохранить',424,399,change(result),{kind:'primary',width:147});
  if(mode==='menu')menu(p,'Оценки',24,263,276,[demo.defenseGrade,demo.correctedGrade].map(value=>[
    String(value),change(value===grade?gradeState(grade,'form'):gradeState(grade,'picked',value)),value===shown,
  ]));
}
function gradeModels() {
  const values=[];
  for(const grade of [0,demo.defenseGrade,demo.correctedGrade]) {
    const initial=gradeState(grade);
    values.push({id:initial,grade,mode:'view'});
    for(const mode of ['form','menu',...(grade?[]:['error'])])values.push({id:gradeState(grade,mode),grade,mode});
    for(const selection of [demo.defenseGrade,demo.correctedGrade].filter(value=>value!==grade)) {
      values.push({id:gradeState(grade,'picked',selection),grade,mode:'form',selection});
    }
    if(grade)for(const mode of ['entered','corrected']) values.push({
      id:gradeState(grade,mode),grade,mode:'view',success:mode==='entered'?'add':'edit',
    });
  }
  return values.map(model=>({...model,values:model.grade?afterGrade(model.grade):DEFAULT}));
}

const person = DATA.newStudent;
const studentState=(stage,mode='view')=>`U-${stage}-${mode}`.toUpperCase();
const studentModels=[
  {stage:0, modes:['view','blank','sample','group','ready','error','group-error']},
  {stage:1, modes:['view','created','edit','change']}, {stage:2, modes:['view','updated']},
].flatMap(({stage,modes})=>modes.map(mode=>({id:studentState(stage,mode),stage,mode,added:stage>0,
  values:{email:stage===2?person.updatedEmail:person.email}})));
function staffStudents() {
  make('S-STUDENTS','Студенты','s','Студенты','Студенты учебных групп кафедры ИУ5');
  const lists=[false,true].map(added=>{
    const people=[...DATA.students,...(added?[person]:[])].sort(nameOrder);
    const master=makeComponent(`Студенты · ${added?'после добавления':'исходный список'}`,CW,461,`TABLE-STUDENTS-${Number(added)}`);
    table(master,{x:0,y:0,headers:['Студент','Учебная группа','Год поступления'],widths:[480,250,375],
      rows:people.map(s=>({cells:[s.name,s.group,'2025'],to:studentCard('s',s)}))});
    return master;
  });
  registerStudentProjection('S-STUDENTS',(parent,model)=>{
    const {mode,added}=model;
    placeInstance(parent,lists[Number(added)],X,mode==='created'?263:181);
    if(added) {
      if(mode==='created')note(parent,'Студент добавлен','Рыбина Яна Олеговна появилась в списке и в составе группы ИУ5-35Б.',X,181,CW,'green');
      return;
    }
    button(parent,'Добавить студента',X+CW-193,102,change(studentState(0,'blank')),{kind:'primary',width:193});
    if(mode!=='view')studentAddForm(parent,mode);
  });
  const id=studentCard('s',person);
  registerStudentProjection(id,(parent,{stage,mode,values})=>{
    if(!stage)return;
    const close=change(studentState(stage));
    if(stage===1)button(parent,'Редактировать',X+517,385,change(studentState(stage,'edit')),{kind:'primary',width:192});
    if(mode==='updated')note(parent,'Контактные данные сохранены','В карточке студента указан новый адрес.',X,454,CW,'green');
    if(!['edit','change'].includes(mode))return;
    const p=modal(parent,'Редактирование студента',person.name,570,300,close);
    field(p,'Электронная почта',mode==='change'?person.updatedEmail:values.email,24,103,522);
    if(mode==='edit')button(p,'Подставить новый адрес',24,179,change(studentState(stage,'change')),{width:224});
    button(p,'Сохранить',398,244,mode==='change'?change(studentState(2,'updated')):close,{kind:'primary',width:148});
  });
}
function studentAddForm(parent,mode) {
  const to=mode=>change(studentState(0,mode));
  const filled=!['blank','error'].includes(mode), ready=mode==='ready';
  const p=modal(parent,'Добавление студента','Новая карточка студента',730,524,to('view'));
  if(!filled)button(p,'Подставить пример',511,31,to('sample'),{width:195});
  field(p,'Фамилия *',filled?person.surname:'Введите фамилию',24,101,323,{placeholder:!filled,error:mode==='error'?'Укажите фамилию. Для демонстрации подставьте пример.':null});
  field(p,'Имя *',filled?person.firstName:'Введите имя',371,101,335,{placeholder:!filled});
  field(p,'Отчество',filled?person.patronymic:'При наличии',24,208,323,{placeholder:!filled});
  field(p,'Дата рождения',filled?formatDate(person.birthDate):'ДД.ММ.ГГГГ',371,208,335,{placeholder:!filled});
  field(p,'Электронная почта',filled?person.email:'name@example.test',24,310,323,{placeholder:!filled});
  const groupValue=ready?person.group:filled?'Выберите группу':'Сначала подставьте пример';
  field(p,'Учебная группа *',groupValue,371,310,335,{drop:filled,disabled:!filled,placeholder:!ready,
    to:filled?to(mode==='group'?'sample':'group'):null,error:mode==='group-error'?'Выберите учебную группу.':null});
  text(p,'* Обязательные поля',24,415,{size:13,color:C.muted});
  button(p,'Добавить',573,468,ready?change(studentState(1,'created')):to(filled?'group-error':'error'),{kind:'primary',width:133});
  if(mode==='group')menu(p,'Учебные группы',371,375,335,[[person.group,to('ready'),false]]);
}

function resultSelection(group=0,subject=0,search=false,desc=false,type=0,date=0) {
  const mode=search?(desc?'SEARCH-DESC':'SEARCH'):(desc?'DESC':'LIST');
  return `F-${group}${subject}-${mode}`+(type||date?`-T${type}D${date}`:'');
}
const resultTableY=328;
const resultWidths=[262,112,251,111,82,308];
const resultRecords=Object.values(lessons).flatMap(l=>roster(courses[l.course].group).map(s=>({l,s,c:courses[l.course]})));
function staffFilters() {
  const f=make('R-ALL','Результаты контроля','s',controlSection,'Осенний семестр · 2026/2027');
  registerGradeProjection('R-ALL',(parent,{values})=>{
    const offset=resultWidths.slice(0,4).reduce((a,b)=>a+b,0);
    for(const row of [0,2,4]){
      const y=resultTableY+43+47*row;
      frame(parent,'Фон оценки',X+offset,y,CW-offset,47,C.lightBlue);
      text(parent,values.grade,X+offset+14,y+13,{size:14,color:C.body});
      text(parent,values.gradeStatus,X+offset+resultWidths[4]+14,y+13,{size:14,color:C.body});
    }
  });
  const pane=buildResultFilters().createInstance();
  f.appendChild(pane); pane.name='Выборка результатов'; pane.x=X; pane.y=181;
  LAYERS_ABOVE_STATE.set('R-ALL',pane);
}

function buildResultFilters() {
  const groupNames=['Все группы',...DATA.groups.map(g=>g.number)];
  const subjects=['Все дисциплины',...DATA.disciplines.map(d=>d.name)];
  const types=['Все виды',...new Set(DATA.lessons.map(l=>l.controlType))];
  const dates=['Все даты',...new Set(DATA.lessons.map(l=>formatDate(l.date)))];
  const models=[];
  for(const type of types.keys())for(const date of dates.keys())
  for(const group of groupNames.keys())for(const subject of subjects.keys()) {
    for(const search of [false,true])for(const desc of [false,true]) {
      const label=`Группа=${group}, Дисциплина=${subject}, Поиск=${search?'Зверева':'Все'}, Порядок=${desc?'Я–А':'А–Я'}, Контроль=${type}, Дата=${date}`;
      models.push({id:resultSelection(group,subject,search,desc,type,date),label,group,subject,search,desc,type,date});
    }
  }
  const defaultId=resultSelection();
  const panes=new Map();
  const filter=buildSet('Выборка результатов',models,CW,577,(root,{group,subject,search,desc,type,date})=>{
    const control=frame(root,'Поиск и фильтры',0,0,CW,132,C.white,{radius:10,border:C.border});
    const view=({g=group,s=subject,find=search,reverse=desc,t=type,d=date})=>change(resultSelection(g,s,find,reverse,t,d));
    field(control,'Поиск по фамилии',search?'Зверева':'Зверева · найти',16,10,215,
      {icon:'search',placeholder:!search,to:view({find:!search})});
    function options(values,selected,x,y,widths,prop) {
      values.forEach((value,i)=>{
        const width=widths[i];
        button(control,value,x,y,i===selected?null:view({[prop]:i}),{width,kind:i===selected?'primary':'secondary'});
        x+=width+8;
      });
    }
    text(control,'Группа',249,10,{size:13,weight:'semibold',color:C.body});
    options(groupNames,group,249,34,[101,101,101],'g');
    text(control,'Дисциплина',586,10,{size:13,weight:'semibold',color:C.body});
    options(subjects,subject,586,34,[148,139,231],'s');
    options(types,type,16,83,[100,185,253],'t');
    options(dates,date,586,83,[100,119,119],'d');
    const hasConditions=Boolean(group||subject||search||desc||type||date);
    button(control,'Сбросить',997,83,hasConditions?change(defaultId):null,{kind:hasConditions?'secondary':'disabled',width:123});
    const relevant=resultRecords.filter(({s,c,l})=>
      (!group||groupNames[group]===c.group)&&(!subject||subjects[subject]===labelCourse(c))&&
      (!type||types[type]===l.controlType)&&(!date||dates[date]===formatDate(l.date))&&(!search||s.id===demo.student))
      .sort((a,b)=>nameOrder(a.s,b.s)*(desc?-1:1));
    const tableKey=JSON.stringify([desc,relevant.map(({s,l})=>[s.id,l.id])]);
    if(!panes.has(tableKey)) {
      const member=makeComponent(`Таблица результатов · ${panes.size+1}`,CW,430,`TABLE-R-${panes.size+1}`);
      const rows=relevant.map(({l,s})=>({cells:resultCells(s,l,true),to:resultCard('s',s,l),highlight:s.id===demo.student,projectGrade:s.id===demo.student}));
      const visibleTable=table(member,{x:0,y:0,headers:['Студент','Группа','Дисциплина','Дата','Оценка','Состояние'],widths:resultWidths,rows,projection:true,
        empty:rows.length?null:'Измените условия поиска или сбросьте фильтры.',
        sort:true,desc});
      frame(member,'Фон ниже списка',0,visibleTable.height,CW,member.height-visibleTable.height,C.bg);
      panes.set(tableKey,member);
    }
    const source=panes.get(tableKey);
    const instance=source.createInstance(); root.appendChild(instance); instance.x=0; instance.y=resultTableY-181;
    const hotspot=frame(root,'Сортировка по студенту',0,resultTableY-181,262,43);
    action(hotspot,'Поменять сортировку',view({reverse:!desc}));
  });
  return filter.get(defaultId);
}

function pdfDialog() {
  const w=640,h=419;
  const overlay=frame(screenPage,'Оверлей / Сохранение PDF',-1200,2650,w,h);
  tag(overlay,'O-PDF','Сохранение PDF','Сотрудник кафедры','Ведомости','overlay'); OVERLAYS.set('O-PDF',overlay);
  const names=['Ведомость.pdf','Ведомость_декабрь.pdf'], folders=['Документы / Ведомости','Загрузки'];
  const states=[];
  const id=(n,f,mode='options')=>`PDF-${n}${f}-${mode}`.toUpperCase();
  for(let n=0;n<2;n++)for(let f=0;f<2;f++)for(const mode of ['options','saved'])
    states.push({id:id(n,f,mode),n,f,mode,label:`Имя=${n}, Папка=${f}, Вид=${mode}`});
  const variants=buildSet('Сохранение PDF',states,w,h,(root,{n,f,mode})=>{
    const p=frame(root,mode==='saved'?'Ведомость сохранена':'Сохранить ведомость',0,0,w,h,C.white,{radius:15,border:C.border});
    text(p,mode==='saved'?'Ведомость сохранена':'Сохранить ведомость',24,23,{size:24,weight:'semibold'});

    if(mode==='saved') {
      text(p,`${folders[f]} / ${names[n]}`,24,69,{size:15,color:C.body});
      note(p,'Формат PDF','Сохранение показано в демонстрационном режиме.',24,116,w-48,'green');
      button(p,'Готово',442,354,closeOverlay,{kind:'primary',width:174});
      return;
    }
    text(p,'Выберите имя и папку для файла.',24,65,{size:14,color:C.muted});
    const info=frame(p,'Параметры файла',24,108,592,204,C.subtle,{radius:10});
    for(const [title,values,selected,y,prefix,field] of [
      ['Имя файла',names,n,12,'Имя',(v)=>id(v,f)],['Папка',folders,f,84,'Папка',(v)=>id(n,v)],
    ]){
      text(info,title,12,y,{size:13,weight:'semibold',color:C.body});
      values.forEach((label,i)=>button(info,label,12+i*278,y+24,selected===i?null:change(field(i)),
        {width:264,kind:selected===i?'primary':'secondary'}));
    }
    text(info,'Формат  PDF (.pdf)',12,169,{size:14,weight:'medium',color:C.body});
    line(p,0,335,w);
    button(p,'Отмена',340,354,closeOverlay,{width:104});
    button(p,'Сохранить',457,354,change(id(n,f,'saved')),{kind:'primary',width:159});
  });
  overlay.appendChild(variants.get(id(0,0)).createInstance());
}
