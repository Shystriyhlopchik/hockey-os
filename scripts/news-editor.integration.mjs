import assert from 'node:assert/strict';

export async function checkNewsEditor({api,cover,ok,uploaded,oldArticle,sharp}) {
 const url=uploaded.url;
 const match=(await api('public')).matches[0];
 const blocks=[
  {type:'heading',text:'Итоги тура'},
  {type:'text',text:'Команды провели встречу на домашней арене.'},
  {type:'image',url,alt:'Матч',caption:'Первый период'},
  {type:'gallery',images:[{url,alt:'Первый снимок'},{url,alt:'Второй снимок'}]},
  {type:'video',url:'https://vkvideo.ru/video-100_20'},
  {type:'list',items:['Север|2:1|Волга'],sportLayout:'score'},
  {type:'quote',text:'Спасибо болельщикам!',author:'Капитан'},
  {type:'link',label:'Лига',url:'https://chhl.ru/'}
 ];
 const content={blocks,automaticLead:true,invitation:'До встречи!',matchId:match.id};
 const blank={title:'Редактор ЧХЛ',content:{blocks:[{type:'text',text:''}]}};
 const item=await api('workspace/news','POST',blank,'admin',201);
 const path='workspace/news/'+item.id;
 const key='news/'+item.slug;
 await api(path+'/publish','POST',{},'admin',400);
 await api(path,'PATCH',{content:blank.content,coverUrl:url,excerpt:'Новости с турнирной площадки',published:true},'admin',400);
 assert.equal((await api(path)).published,false);
 ok('Неполный черновик сохраняется, публикация из списка проверяет заполнение');
 const scheduled=await api(path,'PATCH',{expectedUpdatedAt:item.updatedAt,content,coverUrl:url,featuredOrder:0,published:true,publishMsk:'2099-12-01T18:30'});
 assert.equal(scheduled.publishedAt,'2099-12-01T15:30:00.000Z');
 assert.equal(scheduled.scheduled,true);
 assert.equal(scheduled.excerpt,blocks[1].text);
 assert.ok((await api('workspace/news?status=scheduled')).items.some(n=>n.id===item.id));
 for(const route of [key,'news/'+item.id])await api(route,'GET',undefined,'anonymous',404);
 for(const route of ['news?home=1','news','workspace/news?status=published'])assert.ok(!(await api(route)).items.some(n=>n.id===item.id));
 assert.ok(!(await api('public')).news.some(n=>n.id===item.id));
 ok('Публикация идёт по Москве, отложенная статья скрыта в лентах и по всем ссылкам');
 const published=await api(path,'PATCH',{publishMsk:'2024-01-02T18:30',expectedUpdatedAt:scheduled.updatedAt});
 assert.equal(published.scheduled,false);
 assert.equal((await api('news?home=1&limit=1')).items[0].id,item.id);
 assert.notEqual((await api('news?limit=1')).items[0].id,item.id);
 const story=await api(key);
 assert.deepEqual(story.content.blocks.map(b=>b.type),blocks.map(b=>b.type));
 assert.equal(story.content.matchId,match.id);
 assert.equal(story.content.blocks[3].images[1].alt,'Второй снимок');
 assert.equal(story.content.blocks[5].sportLayout,'score');
 assert.equal(story.content.invitation,'До встречи!');
 assert.equal((await api('news?home=1')).items[0].content,undefined);
 ok('Восемь типов блоков, матч, автотекст и отдельный приоритет на главной');
 for(const block of [
  {type:'html'}, {type:'link',label:'Адрес',url:'javascript:void(0)'},{type:'video',url:'https://example.org/video-1_2'},
  {type:'list',sportLayout:'score',items:['А|Б']},{type:'gallery',images:Array(31).fill({url,alt:'Фото'})},
  {type:'image',url:'/uploads/news/11111111-1111-4111-8111-111111111111.png',alt:'Фото'}
 ])await api(path,'PATCH',{content:{...content,blocks:[blocks[1],block]}},'admin',400);
 await api(path,'PATCH',{publishMsk:'2026-02-31T10:00'},'admin',400);
 await api(path,'PATCH',{content:{...content,matchId:2147483647}},'admin',400);
 await api(path,'PATCH',{featuredOrder:100},'admin',400);
 await api(path,'PATCH',{coverUrl:null},'admin',400);
 await api(path,'PATCH',{content:{...content,automaticLead:false},excerpt:'мало'},'admin',400);
 assert.ok((await api('public')).news.every(n=>n.content===undefined));
 await api(path,'PATCH',{body:'Старая версия клиента'},'admin',409);
 assert.deepEqual((await api(key)).content,story.content);
 ok('Некорректные ссылки, изображения, таблицы и устаревшие правки не изменяют публикацию');
 const updated=await api('workspace/news/'+oldArticle.id,'PATCH',{content:{automaticLead:true,blocks:[{type:'text',text:oldArticle.body}]},publishMsk:'2024-01-02T15:00'});
 assert.equal(updated.slug,oldArticle.slug);
 assert.equal(updated.body,oldArticle.body);
 assert.equal(updated.publishedAt,oldArticle.publishedAt);
 ok('Старая новость без обложки открывается в новом формате без потери адреса и даты');
 const avif=await sharp({create:{width:64,height:64,channels:3,background:'red'}}).avif().toBuffer();
 const converted=await cover(avif,'image/avif');
 assert.match(converted.url,/\.webp$/);
 ok('Изображения AVIF преобразуются в WebP');
}
