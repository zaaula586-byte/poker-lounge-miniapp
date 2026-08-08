(() => {
  'use strict';

  const tg = window.Telegram?.WebApp || null;
  const $ = (q, root=document) => root.querySelector(q);
  const $$ = (q, root=document) => [...root.querySelectorAll(q)];
  const esc = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone = obj => JSON.parse(JSON.stringify(obj));

  const FALLBACK_CONTENT = {
    home:{eyebrow:'PRIVATE MEMBERS CLUB',titleLine1:'Игра',titleLine2:'на уровне.',lead:'Турниры, рейтинг и твой прогресс — теперь прямо в Telegram.',featuredTournamentId:'month-final'},
    tournaments:[
      {id:'month-final',title:'ФИНАЛ МЕСЯЦА',day:'Сегодня',date:'8 августа',time:'19:00',regEnd:'22:30',price:'0 ₽',stack:'50 000',seats:'TOP‑27',occupancy:78,tags:['all','today','freeroll','special'],active:true},
      {id:'win-button',title:'WIN THE BUTTON',day:'Понедельник',date:'10 августа',time:'19:00',regEnd:'22:30',price:'0 ₽',stack:'25 000',seats:'есть места',occupancy:31,tags:['all','freeroll'],active:true},
      {id:'mystery',title:'MYSTERY BOUNTY',day:'Вторник',date:'11 августа',time:'19:00',regEnd:'22:30',price:'по условиям',stack:'40 000',seats:'есть места',occupancy:42,tags:['all','bounty'],active:true}
    ],
    rating:[['Мага МММ',5055],['Руслан Ш.',5045],['Мария З.',4730],['Тимур Г.',2605],['Мартин',2310],['Roma XoXO',2300],['Александр В.',1855],['Джо',1480],['Булат',1470],['Полина К.',1430],['Илья Г.',1220],['Дмитрий Е.',1205],['Андрей М.',1190],['Бувайсар',1070],['Фархат',925],['Максим',870],['Артур',805],['Руслан',760],['Алексей',690],['Никита',620],['Иван',580],['Сергей',535],['Роман',490],['Амина',445],['Данил',410],['Влад',380],['Гора',355]].map(([name,points],i)=>({rank:i+1,name,points,tournaments:Math.max(3,18-i%9),wins:Math.max(0,5-Math.floor(i/5))})),
    news:[
      {id:'news-final',title:'Финал месяца',text:'8 августа — финал месяца. Фуршет с 17:00, старт в 19:00.',active:true},
      {id:'news-rating',title:'Рейтинг обновлён',text:'Актуальный TOP‑27 уже доступен во вкладке «Рейтинг».',active:true}
    ]
  };

  let content=clone(FALLBACK_CONTENT), tournaments=[], rating=[], news=[], home={};

  const rewards = [[20,5],[40,10],[60,15],[80,20],[100,30],[120,30],[140,35],[160,40],[180,45],[200,50]]
    .map(([level,discount])=>({level,discount}));

  const state = {
    screen:'home', user:null, verified:false, isAdmin:false, authError:'', bookings:[], adminBookings:[], adminDraft:null,
    game:{level:1,completed:0,bestScore:0,totalStars:0}, board:[], selected:null, score:0, moves:0, target:0, locked:false
  };

  function initTelegram(){
    if(!tg) return;
    try{
      tg.ready(); tg.expand(); tg.setHeaderColor?.('#090A0C'); tg.setBackgroundColor?.('#090A0C'); tg.disableVerticalSwipes?.();
      tg.onEvent?.('backButtonClicked',()=> state.screen==='admin' ? go('profile') : go('home'));
    }catch(e){ console.warn('Telegram init:', e); }
  }
  function haptic(type='light'){ try{tg?.HapticFeedback?.impactOccurred(type)}catch(_){ } }
  function notify(type='success'){ try{tg?.HapticFeedback?.notificationOccurred(type)}catch(_){ } }

  function applyContent(data){
    content = data && typeof data==='object' ? data : clone(FALLBACK_CONTENT);
    home = {...FALLBACK_CONTENT.home,...(content.home||{})};
    tournaments = (Array.isArray(content.tournaments)?content.tournaments:FALLBACK_CONTENT.tournaments).map(t=>({...t,tags:Array.isArray(t.tags)?t.tags:['all'],active:t.active!==false}));
    rating = (Array.isArray(content.rating)?content.rating:FALLBACK_CONTENT.rating).map((p,i)=>({...p,rank:i+1}));
    news = (Array.isArray(content.news)?content.news:FALLBACK_CONTENT.news).map(n=>({...n,active:n.active!==false}));
    content={...content,home,tournaments,rating,news};
  }

  async function loadContent(){
    // Show cached content instantly, then refresh from Netlify in the background.
    try{
      const cached=JSON.parse(localStorage.getItem('pokerContentCache')||'null');
      if(cached) applyContent(cached); else applyContent(FALLBACK_CONTENT);
    }catch(_){ applyContent(FALLBACK_CONTENT); }
    renderAllContent();

    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),6500);
    try{
      const r=await fetch('/api/content',{cache:'no-store',signal:controller.signal});
      const data=await r.json().catch(()=>({}));
      if(r.ok&&data.content){
        applyContent(data.content);
        localStorage.setItem('pokerContentCache',JSON.stringify(data.content));
        renderAllContent();
      }
    }catch(e){
      if(e?.name!=='AbortError') console.warn('Content refresh:',e);
    }finally{clearTimeout(timer);}
  }

  async function authenticate(){
    const unsafeUser = tg?.initDataUnsafe?.user;
    if(unsafeUser) state.user = unsafeUser;
    state.authError='';
    if(!tg?.initData){ state.authError='Открой Mini App внутри Telegram.'; applyUser(); return; }
    try{
      const r=await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData}),cache:'no-store'});
      const data=await r.json().catch(()=>({}));
      if(r.ok && data.user){
        state.user=data.user;state.verified=true;state.isAdmin=!!data.isAdmin;
        if(data.warning==='missing_admin_id') state.authError='В новом Netlify-проекте не создан ADMIN_CHAT_ID.';
      } else {
        const map={missing_bot_token:'В этом Netlify-проекте нет TELEGRAM_BOT_TOKEN.',missing_init_data:'Открой Mini App именно из Telegram-бота.',missing_admin_id:'В этом Netlify-проекте нет ADMIN_CHAT_ID.',bad_hash:'Токен бота не совпадает с ботом, который открыл Mini App.',stale_auth_date:'Закрой Mini App и открой его заново.'};
        state.authError=map[data.error]||`Ошибка авторизации: ${data.error||('HTTP '+r.status)}`;
      }
    }catch(e){ state.authError='Функция /api/auth не развернута. Нужен Git-деплой Netlify.'; }
    applyUser();
  }

  function initials(name='Poker Lounge'){ return name.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase(); }
  function displayName(){
    if(!state.user) return 'Игрок Poker Lounge';
    return [state.user.first_name,state.user.last_name].filter(Boolean).join(' ') || state.user.username || 'Игрок Poker Lounge';
  }
  function applyUser(){
    const name=displayName();
    $('#profileName').textContent=name;
    $('#helloText').textContent=state.user?`${state.user.first_name || 'Привет'}, всё Poker Lounge теперь в одном месте.`:home.lead;
    $('#profileUsername').textContent=state.user?.username?`@${state.user.username}${state.verified?' • подтверждено Telegram':''}`:(state.user?'Telegram‑профиль':'Открыто вне Telegram');
    $('#profileTelegramId').textContent=state.user?.id ? String(state.user.id) : '—';
    $('#profileInitials').textContent=initials(name); $('#topInitials').textContent=initials(name);
    if(state.user?.photo_url){
      for(const id of ['profileAvatar','topAvatar']){ const img=$('#'+id); img.src=state.user.photo_url; img.hidden=false; img.nextElementSibling && (img.nextElementSibling.hidden=true); }
    }
    $('#bookingName').value=name;
    $('#adminAccessRow').hidden=!state.isAdmin;
    $('#adminLocked').hidden=state.isAdmin;
    $('#adminPanel').hidden=!state.isAdmin;
    const lock=$('#adminLocked p'); if(lock && !state.isAdmin && state.authError) lock.textContent=state.authError;
    updateProfile();
  }

  function showToast(text){ const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),2800); }

  function go(screen){
    if(screen==='admin'&&!state.isAdmin){showToast('Админ‑панель доступна только администратору.');screen='profile';}
    if(!$('.screen[data-screen="'+screen+'"]')) return;
    state.screen=screen;
    $$('.screen').forEach(s=>s.classList.toggle('active',s.dataset.screen===screen));
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.go===screen));
    window.scrollTo({top:0,behavior:'auto'});
    try{ if(screen==='home') tg?.BackButton?.hide(); else tg?.BackButton?.show(); }catch(_){ }
    if(screen==='admin'&&state.isAdmin){ renderAdminEditor(); loadAdminBookings(); }
    haptic('light');
    if(screen!=='admin') window.pokerFxBurst?.();
  }

  function renderHomeCopy(){
    $('#homeEyebrow').textContent=home.eyebrow||''; $('#heroLine1').textContent=home.titleLine1||''; $('#heroLine2').textContent=home.titleLine2||'';
    if(!state.user) $('#helloText').textContent=home.lead||'';
  }
  function featuredTournament(){ return tournaments.find(t=>t.id===home.featuredTournamentId&&t.active!==false) || tournaments.find(t=>t.active!==false); }
  function renderFeatured(){
    const t=featuredTournament();
    if(!t){$('#featuredTournament').innerHTML='<div class="empty-state">Главный турнир пока не выбран.</div>';return;}
    $('#featuredTournament').innerHTML=`<div class="featured-top"><span class="event-chip">${esc(String(t.day||'').toUpperCase())} • ${esc(t.time)}</span><h3>${esc(t.title)}</h3></div><div class="featured-body"><div class="event-meta"><div class="meta-box"><span>Вход</span><b>${esc(t.price)}</b></div><div class="meta-box"><span>Стек</span><b>${esc(t.stack)}</b></div><div class="meta-box"><span>Свободно</span><b>${esc(t.seats)}</b></div></div><div class="seat-row"><span>Заполненность</span><b>${Number(t.occupancy)||0}%</b></div><div class="progress-track"><span style="width:${Math.max(0,Math.min(100,Number(t.occupancy)||0))}%"></span></div><button class="btn primary wide" data-book="${esc(t.id)}" style="margin-top:14px">Забронировать место</button></div>`;
  }
  function renderNews(){
    const list=news.filter(n=>n.active!==false);
    $('#newsList').innerHTML=list.length?list.map(n=>`<article class="news-card"><small>POKER LOUNGE</small><b>${esc(n.title)}</b><p>${esc(n.text)}</p></article>`).join(''):'<div class="empty-state">Новостей пока нет.</div>';
  }

  const filterDefs=[['all','Все'],['today','Сегодня'],['bounty','Bounty'],['special','Special']];
  function renderTournamentFilters(active='all'){ $('#tournamentFilters').innerHTML=filterDefs.map(([id,label])=>`<button class="chip ${id===active?'active':''}" data-filter="${id}">${label}</button>`).join(''); }
  function renderTournaments(filter='all'){
    const list=tournaments.filter(t=>t.active!==false&&(filter==='all'||t.tags.includes(filter)));
    $('#tournamentList').innerHTML=list.map(t=>`<article class="tournament-card"><div class="tournament-card-top"><div class="date">${esc(String(t.day||'').toUpperCase())} • ${esc(String(t.date||'').toUpperCase())} • ${esc(t.time)}</div><h3>${esc(t.title)}</h3></div><div class="tournament-card-body"><div class="detail-row"><span>Конец регистрации</span><b>${esc(t.regEnd)}</b></div><div class="detail-row"><span>Стартовый стек</span><b>${esc(t.stack)}</b></div><div class="detail-row"><span>Свободно</span><b>${esc(t.seats)}</b></div><div class="tournament-actions"><button class="btn primary" data-book="${esc(t.id)}">Записаться</button><div class="price-tag">${esc(t.price)}</div></div></div></article>`).join('') || '<div class="empty-state">В этой категории пока нет турниров.</div>';
  }
  function renderRating(query=''){
    const q=query.trim().toLowerCase(),data=rating.filter(p=>String(p.name).toLowerCase().includes(q)),top=rating.slice(0,3),order=[top[1],top[0],top[2]].filter(Boolean);
    $('#podium').innerHTML=order.map((p,i)=>`<div class="podium-card ${i===1?'first':''}"><div class="podium-avatar">${esc(initials(p.name))}</div><b>${esc(p.name)}</b><small>#${p.rank} • ${Number(p.points)||0} оч.</small></div>`).join('');
    $('#ratingList').innerHTML=data.map(p=>`<div class="rating-row"><span class="rank-badge ${p.rank===1?'top':''}">${p.rank}</span><div class="rating-player"><b>${esc(p.name)}</b><small>${Number(p.tournaments)||0} турниров • ${Number(p.wins)||0} побед</small></div><div class="rating-points"><b>${Number(p.points)||0}</b><small>ОЧКОВ</small></div></div>`).join('') || '<div class="empty-state">Игрок не найден.</div>';
  }
  function renderAllContent(){ renderHomeCopy();renderFeatured();renderTournamentFilters();renderTournaments();renderRating($('#ratingSearch')?.value||'');renderNews();updateProfile(); }

  function currentDiscount(completed=state.game.completed||0){ let d=0;for(const r of rewards)if(completed>=r.level)d=r.discount;return d; }
  function renderRewards(){ $('#rewardsGrid').innerHTML=rewards.map(r=>`<div class="reward-card ${(state.game.completed||0)>=r.level?'unlocked':''}"><small>УРОВЕНЬ ${r.level}</small><b>${r.discount}%</b><span>${(state.game.completed||0)>=r.level?'Открыто':'Скидка'}</span></div>`).join(''); }

  const STORAGE_KEY='pl_progress_v1', BOOKINGS_KEY='pl_bookings_v1';
  function cloudGet(key){ return new Promise(resolve=>{try{if(tg?.CloudStorage?.getItem)tg.CloudStorage.getItem(key,(err,val)=>resolve(err?null:val));else resolve(localStorage.getItem(key));}catch(_){resolve(localStorage.getItem(key));}}); }
  function cloudSet(key,value){ try{if(tg?.CloudStorage?.setItem)tg.CloudStorage.setItem(key,value,()=>{});else localStorage.setItem(key,value);}catch(_){localStorage.setItem(key,value);} }
  async function loadState(){
    try{const raw=await cloudGet(STORAGE_KEY);if(raw){const g=JSON.parse(raw);state.game={...state.game,...g};}}catch(_){ }
    try{const raw=await cloudGet(BOOKINGS_KEY);if(raw)state.bookings=JSON.parse(raw)||[];}catch(_){ }
    updateGameMeta();updateProfile();renderBookings();
  }
  function saveGame(){cloudSet(STORAGE_KEY,JSON.stringify(state.game));} function saveBookings(){cloudSet(BOOKINGS_KEY,JSON.stringify(state.bookings));}

  const kinds=['♠','♥','♦','♣','★','●'],N=7;
  function newLevel(){state.score=0;state.moves=24+Math.floor((state.game.level-1)/35);state.target=600+state.game.level*10;state.selected=null;state.locked=false;state.board=Array.from({length:N*N},()=>randKind());while(findMatches().size){for(const i of findMatches())state.board[i]=randKind();}renderBoard();updateHud();updateGameMeta();}
  function randKind(){return Math.floor(Math.random()*kinds.length)} function idx(r,c){return r*N+c} function rc(i){return[Math.floor(i/N),i%N]} function adjacent(a,b){const[ar,ac]=rc(a),[br,bc]=rc(b);return Math.abs(ar-br)+Math.abs(ac-bc)===1} function swap(a,b){const x=state.board[a];state.board[a]=state.board[b];state.board[b]=x}
  function findMatches(){const m=new Set();for(let r=0;r<N;r++){let start=0;for(let c=1;c<=N;c++){if(c<N&&state.board[idx(r,c)]===state.board[idx(r,start)])continue;if(c-start>=3)for(let x=start;x<c;x++)m.add(idx(r,x));start=c;}}for(let c=0;c<N;c++){let start=0;for(let r=1;r<=N;r++){if(r<N&&state.board[idx(r,c)]===state.board[idx(start,c)])continue;if(r-start>=3)for(let x=start;x<r;x++)m.add(idx(x,c));start=r;}}return m;}
  function renderBoard(){$('#gameBoard').innerHTML=state.board.map((k,i)=>`<button class="tile ${state.selected===i?'selected':''}" data-tile="${i}" data-kind="${k}" aria-label="Фишка ${kinds[k]}">${kinds[k]}</button>`).join('');}
  function updateHud(){$('#scoreValue').textContent=state.score;$('#targetValue').textContent=state.target;$('#movesValue').textContent=state.moves;}
  function updateGameMeta(){const l=state.game.level,d=currentDiscount();$('#levelNumber').textContent=l;$('#levelProgressText').textContent=`${l} / 200`;$('#levelProgressBar').style.width=`${Math.min(100,l/200*100)}%`;$('#discountText').textContent=`${d}%`;$('#homeLevel').textContent=`уровень ${l}`;renderRewards();updateProfile();}
  async function tileClick(i){if(state.locked||state.moves<=0)return;if(state.selected===null){state.selected=i;renderBoard();haptic('soft');return;}if(state.selected===i){state.selected=null;renderBoard();return;}const a=state.selected,b=i;state.selected=null;if(!adjacent(a,b)){state.selected=i;renderBoard();haptic('soft');return;}swap(a,b);let matches=findMatches();if(!matches.size){swap(a,b);renderBoard();haptic('rigid');return;}state.moves--;state.locked=true;renderBoard();await resolveMatches(matches);state.locked=false;updateHud();if(state.score>=state.target)finishLevel(true);else if(state.moves<=0)finishLevel(false);}
  function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
  async function resolveMatches(matches){let combo=1;while(matches.size){matches.forEach(i=>$('.tile[data-tile="'+i+'"]').classList.add('matched'));state.score+=matches.size*50*combo;updateHud();haptic(combo>1?'medium':'light');await sleep(140);for(const i of matches)state.board[i]=null;for(let c=0;c<N;c++){const vals=[];for(let r=N-1;r>=0;r--){const v=state.board[idx(r,c)];if(v!==null)vals.push(v)}for(let r=N-1;r>=0;r--)state.board[idx(r,c)]=vals[N-1-r]??randKind();}renderBoard();await sleep(120);matches=findMatches();combo++;}}
  function finishLevel(won){if(won){notify('success');state.game.bestScore=Math.max(state.game.bestScore,state.score);state.game.totalStars=(state.game.totalStars||0)+3;state.game.completed=Math.max(state.game.completed||0,state.game.level);const justFinished=state.game.level;if(state.game.level<200)state.game.level++;saveGame();updateGameMeta();showInfo('Уровень пройден',justFinished===200?'<p>Все 200 уровней пройдены. Максимальная награда — <b>50%</b>.</p>':`<p>Отлично. Следующий уровень — <b>${state.game.level}</b>.</p><p>Текущая открытая скидка: <b>${currentDiscount()}%</b>.</p>`,'MATCH‑3');newLevel();}else{notify('warning');showInfo('Ходы закончились','<p>Цель уровня пока не набрана. Перезапусти уровень — прогресс по пройденным уровням не потеряется.</p>','MATCH‑3');}}

  function updateProfile(){const l=state.game.level,d=currentDiscount();$('#profileLevel').textContent=l;$('#profileDiscount').textContent=`${d}%`;const name=displayName().toLowerCase();const me=rating.find(p=>String(p.name).toLowerCase()===name);$('#profileRank').textContent=me?`#${me.rank}`:'—';}
  function renderBookings(){const box=$('#myBookings');box.innerHTML=state.bookings.length?state.bookings.slice().reverse().map(b=>`<div class="booking-mini"><small>${esc(b.date||'')} • ${esc(b.time||'')}</small><b>${esc(b.title)}</b><span>${esc(b.status||'Заявка отправлена')}</span></div>`).join(''):'<div class="empty-state">Пока нет записей. Выбери турнир — он появится здесь.</div>';}

  let pendingTournament=null;
  function openBooking(id){const t=tournaments.find(x=>x.id===id);if(!t)return;pendingTournament=t;$('#bookingTitle').textContent=t.title;$('#bookingSummary').innerHTML=`${esc(t.day)}, ${esc(t.date)} • ${esc(t.time)}<br>Регистрация до ${esc(t.regEnd)} • стек ${esc(t.stack)}`;openSheet($('#bookingSheet'));haptic('medium');}
  async function confirmBooking(){
    if(!pendingTournament)return;const name=$('#bookingName').value.trim(),phone=$('#bookingPhone').value.trim(),experience=$('#bookingExperience').value;if(!name||!phone){showToast('Заполни имя и телефон.');notify('warning');return;}
    let booking={id:pendingTournament.id,title:pendingTournament.title,date:pendingTournament.date,time:pendingTournament.time,name,phone,experience,status:'Ожидает подтверждения',createdAt:new Date().toISOString()},sent=false;
    if(tg?.initData){try{const r=await fetch('/api/book',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData,booking})});const data=await r.json();sent=r.ok&&data.ok;if(data.booking)booking={...booking,...data.booking};}catch(_){ }}
    state.bookings.push(booking);saveBookings();renderBookings();closeSheets();notify('success');showToast(sent?'Заявка отправлена администратору.':'Заявка сохранена.');
  }

  function openSheet(sheet){$('#sheetBackdrop').hidden=false;sheet.hidden=false;document.body.style.overflow='hidden';} function closeSheets(){$('#sheetBackdrop').hidden=true;$$('.bottom-sheet').forEach(s=>s.hidden=true);document.body.style.overflow='';}
  function showInfo(title,html,eyebrow='POKER LOUNGE'){$('#infoTitle').textContent=title;$('#infoEyebrow').textContent=eyebrow;$('#infoContent').innerHTML=html;openSheet($('#infoSheet'));}
  function support(){openSheet($('#supportSheet'));setTimeout(()=>$('#supportInput').focus(),80);}
  function supportReply(text){const q=text.toLowerCase(),t=featuredTournament();if((q.includes('сегодня')||q.includes('турнир'))&&t)return `${t.day} — ${t.title}: старт в ${t.time}, регистрация до ${t.regEnd}, стартовый стек ${t.stack}.`;if(q.includes('запис')||q.includes('брон'))return 'Открой вкладку «Турниры», выбери нужный турнир и нажми «Записаться». После отправки заявка появится в профиле.';if(q.includes('рейтинг')||q.includes('очки'))return 'Во вкладке «Рейтинг» можно посмотреть актуальный список и найти игрока по имени.';if(q.includes('игр')||q.includes('match')||q.includes('уров'))return 'В Match‑3 — 200 уровней. Собирай 3+ одинаковых фишки, проходи уровни и открывай скидки до 50%.';return 'Могу подсказать про турниры, запись, рейтинг и Match‑3.';}
  function sendSupport(text){text=(text||$('#supportInput').value).trim();if(!text)return;const box=$('#supportMessages');box.insertAdjacentHTML('beforeend','<div class="message user"></div>');box.lastElementChild.textContent=text;$('#supportInput').value='';setTimeout(()=>{const el=document.createElement('div');el.className='message bot';el.textContent=supportReply(text);box.appendChild(el);box.scrollTop=box.scrollHeight;},220);box.scrollTop=box.scrollHeight;haptic('soft');}
  function about(){showInfo('О клубе','<p>Poker Lounge — закрытый клуб 18+. В Mini App собраны расписание, запись на турниры, рейтинг, профиль игрока и игровая система лояльности.</p>');}

  function adminInput(label,field,value,type='text'){return `<label>${label}<input type="${type}" data-admin-home="${field}" value="${esc(value||'')}"></label>`;}
  function renderAdminEditor(){
    if(!state.isAdmin)return;state.adminDraft=clone(content);
    $('#adminHomeEditor').innerHTML=`${adminInput('Маленькая надпись','eyebrow',home.eyebrow)}${adminInput('Первая строка заголовка','titleLine1',home.titleLine1)}${adminInput('Вторая строка заголовка','titleLine2',home.titleLine2)}<label>Подзаголовок<textarea data-admin-home="lead">${esc(home.lead||'')}</textarea></label><label>Главный турнир<select id="adminFeaturedSelect">${tournaments.filter(t=>t.active!==false).map(t=>`<option value="${esc(t.id)}" ${t.id===home.featuredTournamentId?'selected':''}>${esc(t.title)}</option>`).join('')}</select></label>`;
    renderAdminTournaments(state.adminDraft.tournaments||[]);renderAdminNews(state.adminDraft.news||[]);
    $('#adminRatingText').value=rating.map(p=>`${p.name} — ${p.points}`).join('\n');
    $('#adminLastUpdated').textContent=content.updatedAt?`Последнее сохранение: ${new Date(content.updatedAt).toLocaleString('ru-RU')}`:'Изменения ещё не сохранялись из админ‑панели';
  }
  function renderAdminTournaments(list){
    $('#adminTournamentEditor').innerHTML=list.map((t,i)=>`<article class="admin-edit-card" data-admin-tournament="${i}"><div class="admin-edit-head"><b>${esc(t.title||'Новый турнир')}</b><button class="danger-link" data-admin-delete-tournament="${i}">Удалить</button></div><div class="admin-grid"><label>Название<input data-field="title" value="${esc(t.title||'')}"></label><label>День<input data-field="day" value="${esc(t.day||'')}"></label><label>Дата<input data-field="date" value="${esc(t.date||'')}"></label><label>Время<input data-field="time" value="${esc(t.time||'')}"></label><label>Регистрация до<input data-field="regEnd" value="${esc(t.regEnd||'')}"></label><label>Вход<input data-field="price" value="${esc(t.price||'')}"></label><label>Стек<input data-field="stack" value="${esc(t.stack||'')}"></label><label>Места<input data-field="seats" value="${esc(t.seats||'')}"></label><label>Заполненность %<input data-field="occupancy" type="number" min="0" max="100" value="${Number(t.occupancy)||0}"></label><label>Теги через запятую<input data-field="tags" value="${esc((t.tags||[]).join(', '))}"></label></div><label class="admin-check"><input type="checkbox" data-field="active" ${t.active!==false?'checked':''}> Показывать турнир</label><input type="hidden" data-field="id" value="${esc(t.id||'')}"></article>`).join('');
  }
  function renderAdminNews(list){
    $('#adminNewsEditor').innerHTML=list.map((n,i)=>`<article class="admin-edit-card" data-admin-news="${i}"><div class="admin-edit-head"><b>${esc(n.title||'Новая новость')}</b><button class="danger-link" data-admin-delete-news="${i}">Удалить</button></div><label>Заголовок<input data-field="title" value="${esc(n.title||'')}"></label><label>Текст<textarea data-field="text">${esc(n.text||'')}</textarea></label><label class="admin-check"><input type="checkbox" data-field="active" ${n.active!==false?'checked':''}> Показывать новость</label><input type="hidden" data-field="id" value="${esc(n.id||'')}"></article>`).join('');
  }
  function collectAdminDraft(){
    const draft=state.adminDraft?clone(state.adminDraft):clone(content);draft.home={};$$('[data-admin-home]').forEach(el=>draft.home[el.dataset.adminHome]=el.value);draft.home.featuredTournamentId=$('#adminFeaturedSelect')?.value||'';
    draft.tournaments=$$('[data-admin-tournament]').map((card,i)=>{const obj={};$$('[data-field]',card).forEach(el=>{const f=el.dataset.field;if(f==='active')obj[f]=el.checked;else if(f==='occupancy')obj[f]=Number(el.value)||0;else if(f==='tags')obj[f]=el.value.split(',').map(x=>x.trim()).filter(Boolean);else obj[f]=el.value;});obj.id=obj.id||`t-${Date.now()}-${i}`;return obj;});
    draft.news=$$('[data-admin-news]').map((card,i)=>{const obj={};$$('[data-field]',card).forEach(el=>{const f=el.dataset.field;obj[f]=f==='active'?el.checked:el.value;});obj.id=obj.id||`news-${Date.now()}-${i}`;return obj;});
    draft.rating=$('#adminRatingText').value.split(/\n+/).map(line=>line.trim()).filter(Boolean).map((line,i)=>{const m=line.match(/^(.*?)\s*[—–-]\s*([\d\s]+)$/);if(!m)return null;return {rank:i+1,name:m[1].trim(),points:Number(m[2].replace(/\s/g,''))||0,tournaments:Math.max(0,18-i%9),wins:Math.max(0,5-Math.floor(i/5))};}).filter(Boolean);return draft;
  }
  function addAdminTournament(){state.adminDraft=collectAdminDraft();state.adminDraft.tournaments.push({id:`t-${Date.now()}`,title:'НОВЫЙ ТУРНИР',day:'',date:'',time:'19:00',regEnd:'22:30',price:'',stack:'',seats:'есть места',occupancy:0,tags:['all'],active:true});renderAdminEditorFromDraft();}
  function addAdminNews(){state.adminDraft=collectAdminDraft();state.adminDraft.news.push({id:`news-${Date.now()}`,title:'Новая новость',text:'',active:true});renderAdminEditorFromDraft();}
  function renderAdminEditorFromDraft(){const d=state.adminDraft;const savedContent=content;content=d;applyContent(d);renderAdminEditor();state.adminDraft=d;content=savedContent;applyContent(savedContent);}
  async function saveAdminContent(){
    if(!tg?.initData){showToast('Открой админ‑панель внутри Telegram.');return;}const draft=collectAdminDraft();$('#adminSave').disabled=true;$('#adminSave').textContent='Сохраняю…';
    try{const r=await fetch('/api/content',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData,content:draft})});const data=await r.json().catch(()=>({}));if(!r.ok||!data.ok){const map={missing_bot_token:'Нет TELEGRAM_BOT_TOKEN в этом Netlify-проекте',missing_init_data:'Открой админку из Telegram-бота',missing_admin_id:'Нет ADMIN_CHAT_ID в этом Netlify-проекте',admin_only:'Telegram ID не совпадает с ADMIN_CHAT_ID',bad_hash:'Токен относится к другому боту',blob_write_failed:'Netlify Blobs не дал записать данные'};throw new Error(map[data.error]||data.detail||data.error||('HTTP '+r.status));}applyContent(data.content);localStorage.setItem('pokerContentCache',JSON.stringify(data.content));renderAllContent();renderAdminEditor();notify('success');showToast('Сохранено ✓ Изменения отправлены в Poker Lounge.');}
    catch(e){console.error(e);notify('error');const msg=String(e?.message||'ошибка сервера');showToast('Не сохранилось: '+msg);checkAdminStorage();}
    finally{$('#adminSave').disabled=false;$('#adminSave').textContent='Сохранить изменения';}
  }
  async function loadAdminBookings(){
    if(!state.isAdmin||!tg?.initData)return;$('#adminBookingsList').innerHTML='<div class="empty-state">Загружаю заявки…</div>';
    try{const r=await fetch('/api/admin?initData='+encodeURIComponent(tg.initData),{cache:'no-store'});const data=await r.json();if(!r.ok||!data.ok)throw new Error(data.error);state.adminBookings=data.bookings||[];renderAdminBookings();}catch(_){$('#adminBookingsList').innerHTML='<div class="empty-state">Не удалось загрузить заявки.</div>';}
  }
  function renderAdminBookings(){
    const list=state.adminBookings.slice().reverse();$('#adminBookingsList').innerHTML=list.length?list.map(b=>`<article class="admin-booking"><div><small>${esc(b.date||'')} • ${esc(b.time||'')}</small><b>${esc(b.title||'')}</b><p>${esc(b.name||'')} • ${esc(b.phone||'')}<br>${b.telegram?.username?'@'+esc(b.telegram.username):'Telegram ID '+esc(b.telegram?.id||'—')}</p></div><div class="admin-booking-actions"><span class="status-pill">${esc(b.status||'Ожидает подтверждения')}</span><button data-booking-status="Подтверждено" data-booking-id="${esc(b.bookingId||'')}">✓</button><button data-booking-status="Отклонено" data-booking-id="${esc(b.bookingId||'')}">×</button></div></article>`).join(''):'<div class="empty-state">Заявок пока нет.</div>';
  }
  async function changeBookingStatus(id,status){
    try{const r=await fetch('/api/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({initData:tg.initData,action:'booking_status',id,status})});const data=await r.json();if(!r.ok||!data.ok)throw new Error();state.adminBookings=data.bookings||[];renderAdminBookings();showToast(`Статус: ${status}`);}catch(_){showToast('Не удалось изменить статус.');}
  }



  // Lightweight cinematic poker ambience: chips, cards and soft smoke live behind the UI.
  function initCasinoFx(){
    const canvas=$('#casinoFx');
    if(!canvas||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)return;
    let w=0,h=0,dpr=1,raf=0,last=0;
    const suits=['♠','♥','♦','♣'];
    const ranks=['A','K','Q','J','10'];
    const particles=[];
    const bursts=[];
    const rnd=(a,b)=>a+Math.random()*(b-a);
    function resize(){dpr=Math.min(2,window.devicePixelRatio||1);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
    function seed(){particles.length=0;const count=Math.max(8,Math.min(16,Math.round(w/58)));for(let i=0;i<count;i++)particles.push(makeAmbient(true));}
    function makeAmbient(initial=false){const card=Math.random()<.34;return{kind:card?'card':'chip',x:rnd(-20,w+20),y:initial?rnd(-h,h):rnd(-160,-35),size:card?rnd(20,34):rnd(13,25),vy:rnd(.16,.42),vx:rnd(-.12,.12),rot:rnd(0,Math.PI*2),vr:rnd(-.0025,.0025),alpha:rnd(.18,.48),suit:suits[Math.floor(rnd(0,suits.length))],rank:ranks[Math.floor(rnd(0,ranks.length))]};}
    function roundRect(x,y,w2,h2,r){const rr=Math.min(r,w2/2,h2/2);ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w2,y,x+w2,y+h2,rr);ctx.arcTo(x+w2,y+h2,x,y+h2,rr);ctx.arcTo(x,y+h2,x,y,rr);ctx.arcTo(x,y,x+w2,y,rr);ctx.closePath();}
    function chip(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=p.alpha;const r=p.size;const g=ctx.createRadialGradient(-r*.25,-r*.3,r*.1,0,0,r);g.addColorStop(0,'#f3d89c');g.addColorStop(.42,'#b78e48');g.addColorStop(.7,'#17191e');g.addColorStop(1,'#050608');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(240,211,154,.52)';ctx.lineWidth=1.2;ctx.stroke();ctx.strokeStyle='rgba(240,211,154,.38)';ctx.lineWidth=2;for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.73,Math.sin(a)*r*.73);ctx.lineTo(Math.cos(a)*r*.96,Math.sin(a)*r*.96);ctx.stroke();}ctx.fillStyle='rgba(245,226,188,.72)';ctx.font=`${Math.max(9,r*.72)}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('♠',0,1);ctx.restore();}
    function card(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=p.alpha;const ww=p.size*1.12,hh=p.size*1.52;ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=12;ctx.fillStyle='rgba(235,229,215,.93)';roundRect(-ww/2,-hh/2,ww,hh,3.8);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='rgba(214,176,106,.55)';ctx.lineWidth=.8;ctx.stroke();ctx.fillStyle=(p.suit==='♥'||p.suit==='♦')?'#7f3434':'#141518';ctx.font=`700 ${Math.max(8,p.size*.34)}px Georgia`;ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(p.rank,-ww*.37,-hh*.39);ctx.font=`${Math.max(9,p.size*.42)}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.suit,0,2);ctx.restore();}
    function draw(p){p.kind==='card'?card(p):chip(p);}
    function frame(t){const dt=Math.min(34,t-last||16);last=t;ctx.clearRect(0,0,w,h);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;if(p.y>h+100||p.x<-100||p.x>w+100)Object.assign(p,makeAmbient(false));draw(p);}for(let i=bursts.length-1;i>=0;i--){const p=bursts[i];p.vy+=.00045*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.life-=dt;p.alpha=Math.max(0,p.life/900)*.72;draw(p);if(p.life<=0)bursts.splice(i,1);}raf=requestAnimationFrame(frame);}
    window.pokerFxBurst=()=>{const cx=w*.5,cy=Math.min(h*.58,430);for(let i=0;i<12;i++){const p=makeAmbient(false);p.x=cx+rnd(-24,24);p.y=cy+rnd(-12,12);p.vx=rnd(-.34,.34);p.vy=rnd(-.46,-.10);p.vr=rnd(-.012,.012);p.life=rnd(620,980);p.alpha=.7;bursts.push(p);}const flash=document.createElement('div');flash.className='fx-flash';document.body.appendChild(flash);setTimeout(()=>flash.remove(),650);};
    resize();seed();window.addEventListener('resize',()=>{resize();seed();},{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);}else{last=performance.now();raf=requestAnimationFrame(frame);}});raf=requestAnimationFrame(frame);
  }

  async function checkAdminStorage(){
    if(!state.isAdmin)return false;
    try{const r=await fetch('/api/health',{cache:'no-store'});const data=await r.json();if(r.ok&&data.ok&&data.functions&&data.hasBotToken&&data.hasAdminId){$('#adminLastUpdated').dataset.storage='ok';return true;}console.warn('Storage health:',data);return false;}catch(e){console.warn('Storage health:',e);return false;}
  }

  function initRunnerChip(){
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const chip=document.createElement('button');
    chip.className='runner-chip';
    chip.type='button';
    chip.setAttribute('aria-label','Поймай фишку Poker Lounge');
    chip.innerHTML='<span class="runner-chip-face">PL</span><i class="runner-leg l1"></i><i class="runner-leg l2"></i>';
    document.body.appendChild(chip);

    const bubble=document.createElement('div');
    bubble.className='runner-bubble';
    bubble.textContent='Приходи в Poker Lounge ♠️';
    document.body.appendChild(bubble);

    let moveTimer=null,respawnTimer=null,visible=false;
    const rand=(a,b)=>a+Math.random()*(b-a);
    const safeMove=()=>{
      if(!visible)return;
      const pad=18,nav=110;
      const x=rand(pad,Math.max(pad,innerWidth-82));
      const y=rand(100,Math.max(140,innerHeight-nav-82));
      chip.style.transform=`translate3d(${x}px,${y}px,0) rotate(${rand(-22,22)}deg)`;
    };
    const scheduleMove=()=>{clearInterval(moveTimer);moveTimer=setInterval(safeMove,1150);};
    const spawn=()=>{
      if(document.hidden)return;
      visible=true;chip.classList.add('show');bubble.classList.remove('show');safeMove();scheduleMove();
      setTimeout(()=>{if(visible)safeMove();},120);
    };
    const hideAndRespawn=()=>{
      visible=false;chip.classList.remove('show');clearInterval(moveTimer);clearTimeout(respawnTimer);
      respawnTimer=setTimeout(spawn,rand(28000,52000));
    };
    chip.addEventListener('click',()=>{
      if(!visible)return;
      haptic('heavy');
      const r=chip.getBoundingClientRect();
      bubble.style.left=Math.min(innerWidth-220,Math.max(12,r.left-58))+'px';
      bubble.style.top=Math.max(84,r.top-58)+'px';
      bubble.classList.add('show');
      chip.classList.add('caught');
      window.pokerFxBurst?.();
      showToast('Поймала! Фишка зовёт тебя в Poker Lounge ✨');
      setTimeout(()=>{chip.classList.remove('caught');bubble.classList.remove('show');hideAndRespawn();},1800);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInterval(moveTimer);}else if(visible){safeMove();scheduleMove();}});
    setTimeout(spawn,4200);
  }

  function bind(){
    document.addEventListener('click',e=>{
      const goBtn=e.target.closest('[data-go]');if(goBtn){go(goBtn.dataset.go);return;}
      const book=e.target.closest('[data-book]');if(book){openBooking(book.dataset.book);return;}
      const tile=e.target.closest('[data-tile]');if(tile){tileClick(Number(tile.dataset.tile));return;}
      if(e.target.closest('[data-close-sheet]')||e.target.id==='sheetBackdrop'){closeSheets();return;}
      const action=e.target.closest('[data-action]')?.dataset.action;if(action==='support')support();if(action==='about')about();
      const filter=e.target.closest('[data-filter]');if(filter){renderTournamentFilters(filter.dataset.filter);renderTournaments(filter.dataset.filter);haptic('soft');}
      const period=e.target.closest('[data-period]');if(period){$$('[data-period]').forEach(b=>b.classList.toggle('active',b===period));showToast(`Период: ${period.textContent}`);haptic('soft');}
      const delT=e.target.closest('[data-admin-delete-tournament]');if(delT){e.preventDefault();state.adminDraft=collectAdminDraft();state.adminDraft.tournaments.splice(Number(delT.dataset.adminDeleteTournament),1);renderAdminEditorFromDraft();return;}
      const delN=e.target.closest('[data-admin-delete-news]');if(delN){e.preventDefault();state.adminDraft=collectAdminDraft();state.adminDraft.news.splice(Number(delN.dataset.adminDeleteNews),1);renderAdminEditorFromDraft();return;}
      const bs=e.target.closest('[data-booking-status]');if(bs){changeBookingStatus(bs.dataset.bookingId,bs.dataset.bookingStatus);return;}
    });
    $('#ratingSearch').addEventListener('input',e=>renderRating(e.target.value));$('#confirmBooking').addEventListener('click',confirmBooking);$('#restartLevel').addEventListener('click',()=>{newLevel();showToast('Уровень перезапущен.');});$('#supportSend').addEventListener('click',()=>sendSupport());$('#supportInput').addEventListener('keydown',e=>{if(e.key==='Enter')sendSupport();});$$('#supportSheet [data-quick]').forEach(b=>b.addEventListener('click',()=>sendSupport(b.dataset.quick)));$('#gameHelp').addEventListener('click',()=>showInfo('Как играть','<p>Нажми на одну фишку, затем на соседнюю. Если после обмена получится линия из 3 или больше одинаковых символов, комбинация исчезнет и начислит очки.</p><p>Набери цель до того, как закончатся ходы. Пройденные уровни сохраняются.</p>','MATCH‑3'));
    $('#adminAddTournament').addEventListener('click',addAdminTournament);$('#adminAddNews').addEventListener('click',addAdminNews);$('#adminSave').addEventListener('click',saveAdminContent);$('#adminRefreshBookings').addEventListener('click',loadAdminBookings);
  }

  async function init(){initCasinoFx();
    initRunnerChip();initTelegram();bind();applyContent(FALLBACK_CONTENT);renderAllContent();renderRewards();newLevel();await Promise.all([loadContent(),authenticate(),loadState()]);newLevel();}
  init();
})();
