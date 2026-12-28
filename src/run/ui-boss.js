/* ==== THE BOSS ON EVERY SCREEN ====
   Everything the screens say about who we are hunting comes through here, from the record in RunBosses. */
const RB=window.RunBosses;
const bossNow=()=>RB.of(R2.R);
const bossFoe=id=>!!RB.byFoe(id);
const bt=t=>RB.fill(t,bossNow());
const bossU=()=>r2U(bossNow().short);
const hunterU=()=>r2U(bossNow().hunter);            /* THE REARGUARD */
/* a bank of lines for this hunt: the shared ones that fit, and the boss's own. Banks in BOSS_OWN belong to Kael here; another boss must bring its own */
const BOSS_OWN={log:{trace:1,kael:1},voice:{arrive_trace:1,ev_kael:1},offers:{trace:1},arr:{trace:1},hail:{rear0:1,rear1:1,rear2:1,rearx:1}};
const BOSS_MEMO={};
function bossPool(L,bank,key){
  const B=bossNow(),id=B.id+'/'+bank+'/'+key;if(BOSS_MEMO[id]&&BOSS_MEMO[id].src===L)return BOSS_MEMO[id].out;
  const own=(B.lines[bank]||{})[key]||[],mine=(BOSS_OWN[bank]||{})[key]&&B.id!=='kael',txt=q=>typeof q==='string'?q:q&&q.t||(q&&q.l?q.l.join(' '):Array.isArray(q)?q.join(' '):'');
  let out=(mine?[]:(L||[]).filter(q=>RB.ok(txt(q),B))).concat(own);if(!out.length)out=L||[];BOSS_MEMO[id]={src:L,out};return out;
}
/* the art, size and handling a boss brings for its ships (rec.art = {foeId:{kit,params,skin,size,ship:{nose,eng,guns,mv,lunge,fires},phases:{2:{params,skin}}}}) */
function bossArtIn(){RB.LIST.forEach(b=>Object.keys(b.art||{}).forEach(id=>{const a=b.art[id];R2_ARTDEF[id]={kit:a.kit||'hull',params:a.params,skin:a.skin,ph:a.phases};if(a.size)R2_FOESZ[id]=a.size;if(a.ship)TL_SHIP[id]=a.ship;}));RB.LIST.forEach(b=>Object.assign(TL_ID,b.tells||{}));}
/* who has been hunted and beaten: PROFILE.bosses = {id:{n,w}}. Wins from before there was a choice were all Kael */
function bossRec(id){const P=PROFILE.bosses||(PROFILE.bosses={});if(!P.kael&&PROFILE.wins)P.kael={n:PROFILE.runs||PROFILE.wins,w:PROFILE.wins};return P[id]||{n:0,w:0};}
function bossCount(R){bossRec(R.boss);const P=PROFILE.bosses,q=P[R.boss]=P[R.boss]||{n:0,w:0};q.n++;if(R.over==='won')q.w++;P.last=R.boss;}
/* a new Run: the one you chose, or a surprise that is not the last one */
function bossFor(seed,want){return want&&bossRec(want).w?want:RB.draw(seed,(PROFILE.bosses||{}).last);}
/* names of the trail come from the record too */
Object.defineProperty(R2_TYPE,'trace',{enumerable:true,get:()=>bossNow().traceName});
Object.defineProperty(RunEvents.KINDS,'kael',{enumerable:true,get:()=>bossNow().traceName});
