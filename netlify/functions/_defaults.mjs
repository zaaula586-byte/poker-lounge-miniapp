const ratingBase = [
  ['Мага МММ',5055],['Руслан Ш.',5045],['Мария З.',4730],['Тимур Г.',2605],['Мартин',2310],['Roma XoXO',2300],['Александр В.',1855],['Джо',1480],['Булат',1470],['Полина К.',1430],['Илья Г.',1220],['Дмитрий Е.',1205],['Андрей М.',1190],['Бувайсар',1070],['Фархат',925],['Максим',870],['Артур',805],['Руслан',760],['Алексей',690],['Никита',620],['Иван',580],['Сергей',535],['Роман',490],['Амина',445],['Данил',410],['Влад',380],['Гора',355]
];

export const defaultContent = {
  version: 4,
  updatedAt: null,
  home: {
    eyebrow: 'PRIVATE MEMBERS CLUB',
    titleLine1: 'Игра',
    titleLine2: 'на уровне.',
    lead: 'Турниры, рейтинг и твой прогресс — теперь прямо в Telegram.',
    featuredTournamentId: 'month-final'
  },
  tournaments: [
    {id:'month-final', title:'ФИНАЛ МЕСЯЦА', day:'Сегодня', date:'8 августа', time:'19:00', regEnd:'22:30', price:'0 ₽', stack:'50 000', seats:'TOP‑27', occupancy:78, tags:['all','today','freeroll','special'], active:true},
    {id:'win-button', title:'WIN THE BUTTON', day:'Понедельник', date:'10 августа', time:'19:00', regEnd:'22:30', price:'0 ₽', stack:'25 000', seats:'есть места', occupancy:31, tags:['all','freeroll'], active:true},
    {id:'mystery', title:'MYSTERY BOUNTY', day:'Вторник', date:'11 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'40 000', seats:'есть места', occupancy:42, tags:['all','bounty'], active:true},
    {id:'crazy', title:'CRAZY DAY', day:'Среда', date:'12 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'40 000', seats:'есть места', occupancy:37, tags:['all','special'], active:true},
    {id:'progressive', title:'PROGRESSIVE BOUNTY', day:'Четверг', date:'13 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'40 000', seats:'есть места', occupancy:51, tags:['all','bounty'], active:true},
    {id:'boost', title:'BOOST STACK', day:'Пятница', date:'14 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'усиленный', seats:'есть места', occupancy:29, tags:['all','special'], active:true},
    {id:'bounty-ante', title:'BOUNTY TOURNAMENT • ANTE', day:'Суббота', date:'15 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'40 000', seats:'есть места', occupancy:45, tags:['all','bounty'], active:true},
    {id:'gold-addon', title:'GOLD ADD‑ON', day:'Воскресенье', date:'16 августа', time:'19:00', regEnd:'22:30', price:'по условиям', stack:'40 000', seats:'есть места', occupancy:33, tags:['all','special'], active:true}
  ],
  rating: ratingBase.map(([name,points],i)=>({rank:i+1,name,points,tournaments:Math.max(3,18-i%9),wins:Math.max(0,5-Math.floor(i/5))})),
  news: [
    {id:'news-final', title:'Финал месяца', text:'8 августа — финал месяца. Фуршет с 17:00, старт в 19:00.', active:true},
    {id:'news-rating', title:'Рейтинг обновлён', text:'Актуальный TOP‑27 уже доступен во вкладке «Рейтинг».', active:true},
    {id:'news-game', title:'Match‑3 в Mini App', text:'Проходи уровни и открывай скидки в системе лояльности Poker Lounge.', active:true}
  ]
};
