import { getStore } from '@netlify/blobs';
import { validateInitData, isAdminUser } from './_telegram.mjs';
import { defaultContent } from './_defaults.mjs';

const json = (body, status=200) => Response.json(body, { status, headers:{'cache-control':'no-store'} });
const cleanText = (v,max=160) => String(v ?? '').trim().slice(0,max);
const cleanNumber = (v,min=0,max=9999999) => { const n=Number(v); return Number.isFinite(n)?Math.max(min,Math.min(max,n)):min; };

function sanitizeContent(input={}) {
  const tournaments = Array.isArray(input.tournaments) ? input.tournaments.slice(0,60).map((t,i)=>({
    id:cleanText(t.id||`t-${Date.now()}-${i}`,80).replace(/[^a-zA-Z0-9_-]/g,'-')||`t-${i}`,
    title:cleanText(t.title,80),day:cleanText(t.day,30),date:cleanText(t.date,40),time:cleanText(t.time,10),regEnd:cleanText(t.regEnd,10),
    price:cleanText(t.price,30),stack:cleanText(t.stack,30),seats:cleanText(t.seats,30),occupancy:cleanNumber(t.occupancy,0,100),
    tags:Array.isArray(t.tags)?t.tags.map(x=>cleanText(x,24)).filter(Boolean).slice(0,8):['all'],active:t.active!==false
  })).filter(t=>t.title) : defaultContent.tournaments;

  const rating = Array.isArray(input.rating) ? input.rating.slice(0,300).map((p,i)=>({
    rank:i+1,name:cleanText(p.name,80),points:cleanNumber(p.points,0,999999999),tournaments:cleanNumber(p.tournaments,0,9999),wins:cleanNumber(p.wins,0,9999)
  })).filter(p=>p.name) : defaultContent.rating;

  const news = Array.isArray(input.news) ? input.news.slice(0,30).map((n,i)=>({
    id:cleanText(n.id||`news-${Date.now()}-${i}`,80).replace(/[^a-zA-Z0-9_-]/g,'-')||`news-${i}`,
    title:cleanText(n.title,90),text:cleanText(n.text,280),active:n.active!==false
  })).filter(n=>n.title) : defaultContent.news;

  const h=input.home||{};
  const home={
    eyebrow:cleanText(h.eyebrow||defaultContent.home.eyebrow,60),titleLine1:cleanText(h.titleLine1||defaultContent.home.titleLine1,50),
    titleLine2:cleanText(h.titleLine2||defaultContent.home.titleLine2,50),lead:cleanText(h.lead||defaultContent.home.lead,260),
    featuredTournamentId:cleanText(h.featuredTournamentId||tournaments[0]?.id||'',80)
  };
  if(!tournaments.some(t=>t.id===home.featuredTournamentId&&t.active!==false)) home.featuredTournamentId=tournaments.find(t=>t.active!==false)?.id||'';
  return {version:4,updatedAt:new Date().toISOString(),home,tournaments,rating,news};
}

function contentStore(){ return getStore('poker-lounge-data'); }
const withTimeout=(promise,ms,label)=>Promise.race([promise,new Promise((_,rej)=>setTimeout(()=>rej(new Error(label||'timeout')),ms))]);

export default async (req) => {
  if(req.method==='GET'){
    try{
      const saved=await withTimeout(contentStore().get('content',{type:'json'}),2500,'blob_read_timeout');
      return json({ok:true,content:saved||defaultContent});
    }catch(e){
      console.error('content GET',e);
      return json({ok:true,content:defaultContent,fallback:true,detail:String(e?.message||e)});
    }
  }
  if(req.method!=='POST') return json({ok:false,error:'method_not_allowed'},405);

  let body={}; try{body=await req.json();}catch(_){}
  const check=validateInitData(body.initData,process.env.TELEGRAM_BOT_TOKEN);
  if(!check.ok)return json({ok:false,error:check.error},401);
  if(!isAdminUser(check.user))return json({ok:false,error:'admin_only'},403);

  try{
    const content=sanitizeContent(body.content);
    const store=contentStore();
    await withTimeout(store.setJSON('content',content),4000,'blob_write_timeout');
    return json({ok:true,content});
  }catch(e){
    console.error('content POST',e);
    return json({ok:false,error:'blob_write_failed',detail:String(e?.message||e),runtime:'modern-netlify-functions'},500);
  }
};

export const config = { path:'/api/content' };
