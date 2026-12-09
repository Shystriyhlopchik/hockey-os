import {AppService} from './app.service';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ageOn,roundRobin,FESTIVAL_RULES,STANDARD_RULES,emptyProtocol,resolveProtocol,calculateStandings,validateRules,validateProtocolShape,protocolInMatchTime,sortProtocolRoster,chronologicalProtocolGoals,Protocol,Rules} from './domain';
const rules:Rules={...FESTIVAL_RULES,minSkaters:3,maxSkaters:20};
const match={homeTeamId:1,awayTeamId:2,stage:'regular'};
function protocol():Protocol{const p=emptyProtocol();p.homeRoster=[1,2,3,4].map((id,i)=>({playerId:id,number:id,position:i===0?'G':'F',captain:i===1?'C':'',played:true}));p.awayRoster=p.homeRoster.map(x=>({...x,playerId:x.playerId+10}));return p;}
function goal(p:Protocol,team=1,period=1,time='03:20'){p.goals.push({id:'g'+p.goals.length,teamId:team,period,time,scorerId:team===1?2:12,assist1Id:team===1?3:13,assist2Id:team===1?4:14,situation:'EV'});}
test('Возраст вычисляется по дню рождения',()=>{assert.equal(ageOn('1986-11-09','2026-11-08'),39);assert.equal(ageOn('1986-11-09','2026-11-09'),40);});
test('Два круга: каждая пара играет дважды и не встречается сама с собой',()=>{const rows=roundRobin([1,2,3,4,5,6,7,8],2);assert.equal(rows.length,56);for(let a=1;a<=8;a++)for(let b=a+1;b<=8;b++){assert.equal(rows.filter(x=>x.homeTeamId===a&&x.awayTeamId===b).length,1);assert.equal(rows.filter(x=>x.homeTeamId===b&&x.awayTeamId===a).length,1);}for(let r=1;r<=14;r++){const ids=rows.filter(x=>x.round===r).flatMap(x=>[x.homeTeamId,x.awayTeamId]);assert.equal(new Set(ids).size,ids.length);}});
test('Нечётное число участников не создаёт фиктивную команду',()=>{const rows=roundRobin([1,2,3],1);assert.equal(rows.length,3);assert.ok(rows.every(x=>x.homeTeamId>0&&x.awayTeamId>0));});
test('Гол с двумя ассистентами формирует счёт нужного периода',()=>{const p=protocol();goal(p,1,2);const r=resolveProtocol(p,match,rules);assert.equal(r.homeScore,1);assert.equal(r.periodScores[1].home,1);assert.equal(r.winnerId,1);});
test('Автор не может ассистировать самому себе',()=>{const p=protocol();goal(p);p.goals[0].assist1Id=2;assert.throws(()=>resolveProtocol(p,match,rules),/разными/);});
test('Автор из другой команды отвергается',()=>{const p=protocol();goal(p);p.goals[0].scorerId=12;assert.throws(()=>resolveProtocol(p,match,rules),/отсутствует/);});
test('Не участвовавший игрок не получает гол',()=>{const p=protocol();goal(p);p.homeRoster[1].played=false;assert.throws(()=>resolveProtocol(p,match,rules),/участвовавший/);});
test('Время после окончания 15-минутного периода отвергается',()=>{const p=protocol();goal(p,1,1,'15:01');assert.throws(()=>resolveProtocol(p,match,rules),/пределы/);});
test('Ничья разрешена только в регулярном этапе',()=>{const p=protocol();p.resolution='draw';assert.equal(resolveProtocol(p,match,rules).winnerId,null);assert.throws(()=>resolveProtocol(p,{...match,stage:'quarter'},rules),/Ничья/);});
test('Овертайм завершается первой шайбой',()=>{const p=protocol();p.resolution='overtime';goal(p,1,4,'01:00');assert.equal(resolveProtocol(p,{...match,stage:'semi'},rules).homeScore,1);goal(p,1,4,'02:00');assert.throws(()=>resolveProtocol(p,{...match,stage:'semi'},rules),/первой шайбой/);});
test('Регулярка фестиваля не принимает исход ОТ',()=>{const p=protocol();p.resolution='overtime';goal(p,1,4,'01:00');assert.throws(()=>resolveProtocol(p,match,rules),/не предусматривает/);});
test('Технический результат не создаёт голов игроков',()=>{const p=emptyProtocol();p.resolution='technical';p.manualHomeScore=5;p.manualAwayScore=0;p.technicalReason='Неявка команды';assert.equal(resolveProtocol(p,match,rules).homeScore,5);goal(p);assert.throws(()=>resolveProtocol(p,match,rules));});
test('Итоговый счёт допускается без выдуманных составов',()=>{const p=emptyProtocol();p.detailLevel='score_only';p.manualHomeScore=3;p.manualAwayScore=2;const r=resolveProtocol(p,match,rules);assert.equal(r.homeScore,3);assert.deepEqual(r.periodScores,[]);});
test('Нельзя дублировать номер в составе',()=>{const p=protocol();goal(p);p.homeRoster[1].number=1;assert.throws(()=>resolveProtocol(p,match,rules),/Номера/);});
test('Интервалы вратарей не пересекаются',()=>{const p=protocol();goal(p);p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'25:00'},{teamId:1,playerId:1,from:'24:00',to:'45:00'}];assert.throws(()=>resolveProtocol(p,match,rules),/пересекаются/);});
test('Вратарю нельзя добавить время после матча',()=>{const p=protocol();goal(p);p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'60:00'}];assert.throws(()=>resolveProtocol(p,match,rules),/интервал/);});
test('Полная серия бросков добавляет одну командную шайбу',()=>{const p=protocol();p.resolution='shootout';for(let i=0;i<3;i++){p.shootout.push({teamId:1,playerId:2,goalieId:11,scored:i===0},{teamId:2,playerId:12,goalieId:1,scored:false});}const r=resolveProtocol(p,match,{...STANDARD_RULES,minSkaters:3});assert.equal(r.homeScore,1);assert.equal(p.goals.length,0);});
test('Незавершённая серия бросков отвергается',()=>{const p=protocol();p.resolution='shootout';p.shootout=[{teamId:1,playerId:2,goalieId:11,scored:true},{teamId:2,playerId:12,goalieId:1,scored:false}];assert.throws(()=>resolveProtocol(p,match,{...STANDARD_RULES,minSkaters:3}),/не завершена/);});
test('Таблица учитывает личные встречи трёх команд',()=>{const teams=[1,2,3].map(id=>({id,name:String(id),color:'',abbreviation:''}));const matches=[[1,2,5,0],[2,3,3,0],[3,1,2,0]].map(([homeTeamId,awayTeamId,homeScore,awayScore])=>({homeTeamId,awayTeamId,homeScore,awayScore,stage:'regular',status:'completed',resolution:'regulation'}));const result=calculateStandings(teams,matches,rules);assert.deepEqual(result.map(x=>x.teamId),[1,3,2]);assert.ok(result.every(x=>x.points===2));});
test('Неопубликованные матчи не влияют на таблицу',()=>{const teams=[{id:1,name:'А',color:'',abbreviation:''},{id:2,name:'Б',color:'',abbreviation:''}];const result=calculateStandings(teams,[{...match,homeScore:5,awayScore:0,status:'scheduled',resolution:'regulation'}],rules);assert.ok(result.every(x=>x.played===0&&x.points===0));});
test('Некорректные правила и составные разделы отвергаются',()=>{assert.throws(()=>validateRules({...rules,minSkaters:21,maxSkaters:20}));const p=protocol();(p.goals as any)=[null];assert.throws(()=>validateProtocolShape(p),/раздел/);});

test('Время матча 21:00 во втором и 42:00 в третьем периоде принимается при 3×15 и 3×20',()=>{
  for(const minutes of [15,20]){
    const p=protocol();p.timeBasis='match';goal(p,1,2,'21:00');goal(p,1,3,'42:00');
    const original=structuredClone(p),result=resolveProtocol(p,match,{...rules,periodMinutes:minutes});
    assert.equal(result.homeScore,2);assert.equal(result.periodScores[1].home,1);assert.equal(result.periodScores[2].home,1);
    assert.deepEqual(p,original);
  }
});
test('Время матча проверяется по обеим границам периода с указанием проблемного гола',()=>{
  const p=protocol();p.timeBasis='match';goal(p,1,2,'14:59');
  for(const time of ['14:59','30:01']){p.goals[0].time=time;assert.throws(()=>resolveProtocol(p,match,rules),/Гол №1:.*15:00–30:00/);}
  for(const time of ['15:00','30:00']){p.goals[0].time=time;assert.equal(resolveProtocol(p,match,rules).homeScore,1);}
  p.goals[0].period=3;p.goals[0].time='29:59';assert.throws(()=>resolveProtocol(p,match,rules),/30:00–45:00/);
  p.goals[0].time='45:01';assert.throws(()=>resolveProtocol(p,match,rules),/30:00–45:00/);
  p.goals[0].period=2;p.goals[0].time='19:59';assert.throws(()=>resolveProtocol(p,match,{...rules,periodMinutes:20}),/20:00–40:00/);
  p.goals[0].time='21:60';assert.throws(()=>resolveProtocol(p,match,rules),/Гол №1: Секунды/);
});
test('Удаления используют общее время матча и сообщают номер ошибочной записи',()=>{
  const p=protocol();p.timeBasis='match';goal(p);
  p.penalties=[{id:'match-penalty',teamId:1,playerId:null,period:2,time:'21:00',minutes:2,code:'Командный штраф',start:'21:00',end:'23:00'}];
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.penalties[0].period=3;p.penalties[0].time='42:00';assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.penalties[0].period=2;assert.throws(()=>resolveProtocol(p,match,rules),/Удаление №1:.*15:00–30:00/);
});
test('Общее время овертаймов не удваивается при расчёте интервалов вратаря',()=>{
  for(const [period,time] of [[4,'61:30'],[5,'66:30']] as const){
    const p=protocol();p.timeBasis='match';p.resolution='overtime';goal(p,1,period,time);
    p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:time}];
    assert.equal(resolveProtocol(p,match,{...STANDARD_RULES,minSkaters:3}).homeScore,1);
    p.goalieShifts[0].to=time.slice(0,3)+'31';assert.throws(()=>resolveProtocol(p,match,{...STANDARD_RULES,minSkaters:3}),/интервал/);
  }
});
test('Старые протоколы переводятся в общее время без изменения сохранённых данных и повторного прибавления',()=>{
  const p=protocol();goal(p,1,2,'06:00');goal(p,1,3,'12:00');
  p.penalties=[{id:'legacy-penalty',teamId:1,playerId:null,period:3,time:'12:15',minutes:2,code:'Штраф',start:'42:15',end:'44:15'}];
  p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'45:00'}];
  const original=structuredClone(p),converted=protocolInMatchTime(p,rules);
  assert.equal(converted.timeBasis,'match');assert.deepEqual(converted.goals.map(g=>g.time),['21:00','42:00']);
  assert.equal(converted.penalties[0].time,'42:15');assert.equal(converted.penalties[0].start,'42:15');assert.deepEqual(converted.goalieShifts,p.goalieShifts);
  assert.deepEqual(protocolInMatchTime(converted,rules),converted);assert.deepEqual(p,original);
  assert.deepEqual(resolveProtocol(converted,match,rules),resolveProtocol(p,match,rules));
});
test('Незавершённый старый черновик остаётся доступен для исправления',()=>{
  const p=protocol();goal(p,1,2,'21:00');goal(p,1,3,'не заполнено');
  const converted=protocolInMatchTime(p,rules);
  assert.deepEqual(converted.goals.map(g=>g.time),['21:00','не заполнено']);assert.equal(converted.timeBasis,'match');
  const invalid={...p,timeBasis:'unknown'} as unknown as Protocol;assert.throws(()=>validateProtocolShape(invalid),/формат времени/);
});

function officialSheet():NonNullable<Protocol['sheet']>{return {matchNumber:'Б-27',city:'Чебоксары',startedAt:'2026-11-13T23:15',endedAt:'2026-11-14T01:05',homeStaff:{headCoach:'Тренер А',coach:'',manager:'',representative:''},awayStaff:{headCoach:'Тренер Б',coach:'',manager:'',representative:''},officials:{secretary:'Секретарь'},timeouts:[],missedShots:[],disciplinaryNotes:'',matchNotes:'',injuryNotes:'Служебное уведомление',protestNotes:''};}
test('Дополнительный бланк сохраняет исходный протокол, ночное время и две команды на льду',()=>{
  const p=protocol();goal(p);p.sheet=officialSheet();p.goals[0].homeOnIce=[1,2,3,4];p.goals[0].awayOnIce=[11,12,13,14];p.goals[0].situation='PP2';
  const original=structuredClone(p);assert.equal(resolveProtocol(p,match,rules).homeScore,1);assert.deepEqual(p,original);
});
test('Состав на льду не принимает чужого, не участвовавшего или повторяющегося игрока',()=>{
  const p=protocol();goal(p);p.goals[0].homeOnIce=[12];assert.throws(()=>resolveProtocol(p,match,rules),/на льду/);
  p.goals[0].homeOnIce=[2,2];assert.throws(()=>resolveProtocol(p,match,rules),/шести разных/);
  p.goals[0].homeOnIce=[1];p.homeRoster[0].played=false;assert.throws(()=>resolveProtocol(p,match,rules),/не участвовал/);
});
test('Тайм-ауты и незабитые ШБ используют общее время, не меняют результат и не повторяются',()=>{
  const p=protocol();goal(p);p.sheet=officialSheet();p.sheet.timeouts=[{teamId:1,period:2,time:'21:00'}];
  p.sheet.missedShots=[{id:'missed-shot',teamId:2,playerId:12,goalieId:1,period:3,time:'42:00'}];
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.sheet.timeouts.push({teamId:1,period:3,time:'42:00'});assert.throws(()=>resolveProtocol(p,match,rules),/один тайм-аут/);p.sheet.timeouts.pop();
  p.sheet.missedShots[0].period=2;assert.throws(()=>resolveProtocol(p,match,rules),/не соответствует/);p.sheet.missedShots[0].period=3;
  p.sheet.missedShots[0].goalieId=2;assert.throws(()=>resolveProtocol(p,match,rules),/вратаря соперника/);
});
test('Дата фактического окончания не может быть раньше начала или несуществующей',()=>{
  const p=protocol();goal(p);p.sheet=officialSheet();p.sheet.endedAt='2026-11-13T22:00';assert.throws(()=>resolveProtocol(p,match,rules),/раньше/);
  p.sheet.endedAt='2026-02-30T22:00';assert.throws(()=>resolveProtocol(p,match,rules),/Некорректная дата/);
});
test('Назначенный ШБ без штрафных минут допустим, произвольный нулевой штраф запрещён',()=>{
  const p=protocol();goal(p);p.penalties=[{id:'penalty-shot-award',teamId:1,playerId:2,period:1,time:'01:00',minutes:0,kind:'penalty_shot',code:'ПОДН'}];
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);delete p.penalties[0].kind;assert.throws(()=>resolveProtocol(p,match,rules),/длительность/);
});
test('Забитый штрафной бросок не имеет ассистентов; неверные дополнительные данные отклоняются',()=>{
  const p=protocol();goal(p);p.goals[0].situation='PS';assert.throws(()=>resolveProtocol(p,match,rules),/нет голевых передач/);
  p.goals[0].assist1Id=null;p.goals[0].assist2Id=null;assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.sheet=officialSheet();p.sheet.officials.secretary='x'.repeat(201);assert.throws(()=>validateProtocolShape(p),/Слишком длинное имя/);
  p.sheet=officialSheet();(p.sheet.timeouts as any)=[null];assert.throws(()=>validateProtocolShape(p),/дополнительный раздел/);
});

test('Технические 0:5 и 5:0 сохраняют очки и победы, не добавляя шайбы в обоих профилях',()=>{
  const teams=[1,2].map(id=>({id,name:String(id),color:'',abbreviation:''}));
  for(const profile of [FESTIVAL_RULES,STANDARD_RULES])for(const [homeScore,awayScore] of [[0,5],[5,0]]){
    const rows=calculateStandings(teams,[{...match,homeScore,awayScore,status:'completed',resolution:'technical'}],profile);
    const winner=rows.find(row=>row.teamId===(homeScore>awayScore?1:2))!;
    const loser=rows.find(row=>row.teamId!==(homeScore>awayScore?1:2))!;
    assert.equal(winner.points,profile.pointsWin);assert.equal(winner.wins,1);assert.equal(loser.losses,1);
    assert.equal(loser.points,profile.pointsLoss);
    assert.ok(rows.every(row=>row.played===1&&row.goalsFor===0&&row.goalsAgainst===0&&row.difference===0));
  }
});

test('Обычная победа 5:0 полностью учитывается в шайбах, даже рядом с технической',()=>{
  const teams=[1,2].map(id=>({id,name:String(id),color:'',abbreviation:''}));
  const rows=calculateStandings(teams,[
    {...match,homeScore:5,awayScore:0,status:'completed',resolution:'regulation'},
    {...match,homeScore:0,awayScore:5,status:'completed',resolution:'technical'},
  ],rules);
  const home=rows.find(row=>row.teamId===1)!,away=rows.find(row=>row.teamId===2)!;
  assert.equal(home.played,2);assert.equal(home.wins,1);assert.equal(home.losses,1);
  assert.equal(home.goalsFor,5);assert.equal(home.goalsAgainst,0);assert.equal(home.difference,5);
  assert.equal(away.goalsFor,0);assert.equal(away.goalsAgainst,5);assert.equal(away.difference,-5);
});

test('Условные шайбы не участвуют в мини-таблице личных встреч при равенстве очков',()=>{
  const teams=[1,2,3].map(id=>({id,name:String(id),color:'',abbreviation:''}));
  const matches=[
    {homeTeamId:1,awayTeamId:2,homeScore:5,awayScore:0,resolution:'technical'},
    {homeTeamId:2,awayTeamId:3,homeScore:3,awayScore:0,resolution:'regulation'},
    {homeTeamId:3,awayTeamId:1,homeScore:2,awayScore:0,resolution:'regulation'},
  ].map(game=>({...game,status:'completed',stage:'regular'}));
  const rows=calculateStandings(teams,matches,rules);
  assert.deepEqual(rows.map(row=>row.teamId),[2,3,1]);
  assert.ok(rows.every(row=>row.points===rules.pointsWin&&row.wins===1));
  assert.equal(rows.find(row=>row.teamId===1)!.difference,-2);
});

test('Выгрузка сортирует состав и время событий, сохраняя исходный порядок сохранённого протокола',()=>{
  const roster=[{number:2,position:'F' as const},{number:30,position:'G' as const},{number:1,position:'G' as const},{number:9,position:'D' as const}];
  const original=structuredClone(roster);
  assert.deepEqual(sortProtocolRoster(roster).map(row=>row.number),[1,30,2,9]);assert.deepEqual(roster,original);
  const events=[{period:3,time:'42:00'},{period:1,time:'10:00'},{period:1,time:'9:00'},{period:2,time:'21:00'}];
  const saved=structuredClone(events);
  assert.deepEqual(chronologicalProtocolGoals(events).map(goal=>goal.time),['9:00','10:00','21:00','42:00']);
  assert.deepEqual(events,saved);
});

test('Строгий протокол требует полные интервалы, старый формат остаётся читаемым',()=>{
  const p=protocol();goal(p);assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.goalieStatsVersion=1;assert.throws(()=>resolveProtocol(p,match,rules),/интервалы/);
  p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'45:00'},{teamId:2,playerId:11,from:'00:00',to:'45:00'}];
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);p.goals[0].goalieId=1;assert.throws(()=>resolveProtocol(p,match,rules),/не согласованы/);
});
test('Строгий протокол разрешает уточнить вратаря при замене в секунду гола',()=>{
  const p=protocol();p.timeBasis='match';p.goalieStatsVersion=1;p.homeRoster.push({playerId:5,number:5,position:'G',captain:'',played:true});goal(p,2,2,'25:00');
  p.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'25:00'},{teamId:1,playerId:5,from:'25:00',to:'45:00'},{teamId:2,playerId:11,from:'00:00',to:'45:00'}];
  assert.throws(()=>resolveProtocol(p,match,rules),/совпал/);p.goals[0].goalieId=1;assert.equal(resolveProtocol(p,match,rules).awayScore,1);
});

test('КН суммирует шайбы и секунды всех матчей, а не средние коэффициенты; неполный матч не даёт ложный ноль',()=>{
  const first=protocol();first.timeBasis='match';goal(first,2,1,'03:00');goal(first,2,2,'21:00');
  first.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'45:00'},{teamId:2,playerId:11,from:'00:00',to:'45:00'}];
  const second=protocol();second.timeBasis='match';second.homeRoster.push({playerId:5,number:5,position:'G',captain:'',played:true});
  for(const time of ['03:00','06:00','09:00'])goal(second,2,1,time);
  second.goalieShifts=[{teamId:1,playerId:1,from:'00:00',to:'15:00'},{teamId:1,playerId:5,from:'15:00',to:'45:00'},{teamId:2,playerId:11,from:'00:00',to:'45:00'}];
  const players=[1,2,3,4,5,11,12,13,14].map(id=>({id,lastName:'Тест'+id,firstName:'Имя',middleName:'',position:[1,5,11].includes(id)?'G':'F'}));
  const app=new AppService({} as any),games=[1,2,3].map(id=>({...match,id,tournamentId:1}));
  const revisions=[first,second].map((p,index)=>({matchId:index+1,protocol:p,identities:{}}));
  let stats=app.statistics(revisions as any,games as any,players as any,[{id:1,rules}]);
  let keeper=stats.find(row=>row.playerId===1);assert.equal(keeper.games,2);assert.equal(keeper.goalieSeconds,3600);assert.equal(keeper.goalsAgainst,5);assert.equal(keeper.goalsAgainstAverage,5);
  const missing=protocol();goal(missing,2);revisions.push({matchId:3,protocol:missing,identities:{}});
  stats=app.statistics(revisions as any,games as any,players as any,[{id:1,rules}]);keeper=stats.find(row=>row.playerId===1);
  assert.equal(keeper.goalsAgainst,null);assert.equal(keeper.goalsAgainstAverage,null);assert.equal(keeper.knownGoalsAgainst,5);assert.equal(keeper.goalieUntrackedGames,1);assert.equal(keeper.goalieTrackedGames,2);
});

import {protocolPlayerIds,playerProtocolNeedles} from './player-references';

test('MVP может быть участвовавшим вратарём любой команды, выбор необязателен',()=>{
  const p=protocol();goal(p);p.bestPlayerId=11;
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.bestPlayerId=null;assert.equal(resolveProtocol(p,match,rules).homeScore,1);
});
test('MVP из другой заявки, запасной и технический результат отвергаются',()=>{
  const p=protocol();goal(p);p.bestPlayerId=999;
  assert.throws(()=>resolveProtocol(p,match,rules),/должен участвовать/);
  p.bestPlayerId=11;p.awayRoster[0].played=false;
  assert.throws(()=>resolveProtocol(p,match,rules),/должен участвовать/);
  p.awayRoster[0].played=true;p.detailLevel='score_only';
  assert.throws(()=>resolveProtocol(p,match,rules),/полного игрового/);
  p.detailLevel='full';p.resolution='technical';
  assert.throws(()=>resolveProtocol(p,match,rules),/полного игрового/);
  (p as any).bestPlayerId='11';assert.throws(()=>validateProtocolShape(p),/лучший игрок/);
});
test('Большинство и пустые ворота сохраняются независимо без пропущенной шайбы вратарю',()=>{
  const p=protocol();goal(p);Object.assign(p.goals[0],{strength:'PP',goalType:'empty_net',situation:'EN',goalieId:null});
  const copy=structuredClone(p);assert.equal(resolveProtocol(p,match,rules).homeScore,1);assert.deepEqual(p,copy);
  p.goals[0].goalieId=11;assert.throws(()=>resolveProtocol(p,match,rules),/вратаря и тип/);
});
test('Несогласованные типы голов не проходят публикацию, старый EN не требует выдумывать составы',()=>{
  const p=protocol();goal(p);p.goals[0].situation='EN';assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  Object.assign(p.goals[0],{strength:'PP',goalType:'regular'});assert.throws(()=>resolveProtocol(p,match,rules),/не соответствует/);
  p.goals[0].situation='PP';assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.goals[0].strength=null;assert.throws(()=>resolveProtocol(p,match,rules),/численный состав/);
  Object.assign(p.goals[0],{goalType:'penalty_shot',situation:'PS',strength:'PP'});assert.throws(()=>resolveProtocol(p,match,rules),/штрафного броска/);
  p.goals[0].strength=null;assert.throws(()=>resolveProtocol(p,match,rules),/голевых передач/);
  p.goals[0].assist1Id=null;p.goals[0].assist2Id=null;assert.equal(resolveProtocol(p,match,rules).homeScore,1);
});
test('Удаление во втором периоде использует накопленное начало и не преобразует его дважды',()=>{
  const p=protocol();p.timeBasis='match';goal(p);p.penalties=[{id:'p1',teamId:1,playerId:2,period:2,time:'21:00',start:'21:00',end:'23:00',timingMode:'start',minutes:2,code:'ПОДН'}];
  const copy=structuredClone(p);assert.equal(resolveProtocol(p,match,rules).homeScore,1);assert.deepEqual(p,copy);
  p.penalties[0].time='20:00';assert.throws(()=>resolveProtocol(p,match,rules),/Момент назначения/);
  p.penalties[0].timingMode='separate';assert.equal(resolveProtocol(p,match,rules).homeScore,1);
});
test('Отдельное назначение может предшествовать началу удаления в следующем периоде',()=>{
  const p=protocol();p.timeBasis='match';goal(p);p.penalties=[{id:'p1',teamId:1,playerId:2,period:1,time:'14:30',start:'15:10',end:'17:10',timingMode:'separate',minutes:2,code:'ПОДН'}];
  assert.equal(resolveProtocol(p,match,rules).homeScore,1);
  p.penalties[0].start='14:00';assert.throws(()=>resolveProtocol(p,match,rules),/Момент назначения/);
  p.penalties[0].start='15:10';p.penalties[0].end='46:00';assert.throws(()=>resolveProtocol(p,match,rules),/пределы/);
  p.penalties[0].end='';assert.equal(resolveProtocol(p,match,rules).homeScore,1);
});
test('MVP участвует в проверке ссылок при удалении игрока, числа других полей не считаются ссылками',()=>{
  const p=emptyProtocol();p.bestPlayerId=777;p.spectators=888;
  assert.deepEqual(protocolPlayerIds(p),[777]);
  assert.ok(playerProtocolNeedles(777).includes('{"bestPlayerId":777}'));
});

test('Штрафные минуты таблицы учитывают только сыгранную регулярку, включая командные штрафы',()=>{
  const teams=[{id:1,name:'А',color:'#123',abbreviation:'А'},{id:2,name:'Б',color:'#456',abbreviation:'Б'}];
  const played={homeTeamId:1,awayTeamId:2,homeScore:2,awayScore:1,stage:'regular',status:'completed',resolution:'regulation',penalties:[{teamId:1,minutes:2},{teamId:1,minutes:4},{teamId:2,minutes:5}]};
  const matches=[played,{...played,stage:'final'},{...played,status:'scheduled'},{...played,status:'cancelled'},{...played,resolution:'technical'}];
  const table=calculateStandings(teams,matches,rules);
  assert.equal(table.find(row=>row.teamId===1)!.penaltyMinutes,6);
  assert.equal(table.find(row=>row.teamId===2)!.penaltyMinutes,5);
  assert.equal(calculateStandings(teams,[],rules)[0].penaltyMinutes,0);
});
