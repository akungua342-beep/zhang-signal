// ZHANG SIGNAL XAUUSD - mesin sinyal server. Dijalankan tiap 5 menit oleh GitHub Actions. Tanpa API key.
// Riwayat di data/signals.json hanya DITAMBAH dan DIPERBARUI statusnya, tidak pernah dihapus.
import fs from 'node:fs';
const FILE='data/signals.json',PV=0.1,SLMIN=50,TPMIN=[100,150,200],SLMAX=150; // 1 pip = $0,10 = 10 poin
const CF={scalp:{bi:1,ei:0,exp:72e5,rr:1.5},intra:{bi:2,ei:1,exp:864e5,rr:2}};
const TFS=['5m','15m','1h'],SEC={'5m':300,'15m':900,'1h':3600};
const J=async u=>{const r=await fetch(u,{headers:{'user-agent':'zhang-signal/1.0'}});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
const nm=(rows,sec,m)=>rows.map(m).map(x=>({t:x[0]*1000,o:+x[1],h:+x[2],l:+x[3],c:+x[4],e:x[0]*1000+sec*1000-1}));
const SRC=[
 ['Kraken',async(i,l)=>{const s=SEC[i],j=await J('https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval='+s/60),k=Object.keys(j.result).find(x=>x!=='last');return nm(j.result[k].slice(-l),s,r=>[r[0],r[1],r[2],r[3],r[4]])}],
 ['Coinbase',async(i,l)=>{const s=SEC[i],r=await J('https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity='+s);return nm(r.reverse().slice(-l),s,x=>[x[0],x[3],x[2],x[1],x[4]])}],
 ['Gate.io',async(i,l)=>{const s=SEC[i],r=await J('https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=PAXG_USDT&interval='+i+'&limit='+l);return nm(r,s,x=>[+x[0],x[5],x[3],x[4],x[2]])}],
 ['Binance',async(i,l)=>(await J('https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval='+i+'&limit='+l)).map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],e:x[6]}))]];
async function load(){const er=[];for(const [n,f] of SRC){try{const D=await Promise.all(TFS.map(t=>f(t,t==='5m'?300:500)));if(D[0].length<30||D[1].length<210||D[2].length<210)throw new Error('data kurang');return{src:n,D}}catch(e){er.push(n+': '+e.message)}}throw new Error(er.join(' | '))}
const ema=(v,n)=>{const k=2/(n+1);let e=v[0];return v.map(x=>(e=x*k+e*(1-k)))};
const atr=(a,n)=>{const m=a.slice(-n-1);let s=0;for(let i=1;i<m.length;i++)s+=Math.max(m[i].h-m[i].l,Math.abs(m[i].h-m[i-1].c),Math.abs(m[i].l-m[i-1].c));return s/n};
function levels(h){const C=h.map(x=>x.c),r=[],d=3;for(let i=d;i<C.length-d;i++){const L=C.slice(i-d,i),R=C.slice(i+1,i+d+1),a=C[i]>Math.max(...L)&&C[i]>=Math.max(...R),v=C[i]<Math.min(...L)&&C[i]<=Math.min(...R);if(!a&&!v)continue;const p=C[i];let t=0;for(let j=i+2;j<h.length;j++){if(a?h[j].h>=p:h[j].l<=p){t=1;break}}if(!t)r.push({p,a})}return r}
// SL minimal 50 pips (500 poin); TP minimal 100/150/200 pips dan selalu minimal 2R/3R/4R dari SL
function tg(en,d,sl){const slp=Math.max(SLMIN,Math.ceil(Math.abs(en-sl)/PV-1e-9));if(slp>SLMAX)return null;const tpp=TPMIN.map((x,i)=>Math.max(x,(i+2)*slp));
 return{sl:+(en-d*slp*PV).toFixed(2),tp:+(en+d*tpp[2]*PV).toFixed(2),tps:tpp.map(x=>+(en+d*x*PV).toFixed(2)),pip:{pv:PV,slp,tpp}}}
const PLM={scalp:15,intra:40},NEAR=.3;
function mkr(r,live,M,now){r.t=now;r.ct=M[M.length-1].e;r.px0=live;r.hit=0;const dn=r.en-live;if(Math.abs(dn)<=NEAR){r.ot=(r.d>0?'BUY':'SELL')+' (market)';r.st='open';r.ft=now}else{r.ot=(r.d>0?'BUY ':'SELL ')+((r.d>0)===(dn<0)?'LIMIT':'STOP');r.st='pend'}return r}
function fin(s,et){s.st='tp';s.et=et;s.pp=s.pip.tpp[s.hit-1];s.rs=s.pp/s.pip.slp}
function track(M,live,now,c,s){if(s.st!=='open'&&s.st!=='pend')return;const rk=Math.abs(s.en-s.sl)||1,dn=s.ot?(s.ot==='BUY LIMIT'||s.ot==='SELL STOP'):s.d>0,t1=s.tps[0];s.hit=s.hit||0;
 for(const k of M){if(k.t<=s.ct)continue;if(k.e>(s.st==='pend'?s.t:(s.ft||s.t))+c.exp)break;
  if(s.st==='pend'){if(!(dn?k.l<=s.en:k.h>=s.en)){if((s.d>0?k.h>=t1:k.l<=t1)||(s.d>0?k.l<=s.sl:k.h>=s.sl)){s.st='cx';s.et=k.e;s.rs=0;break}continue}s.st='open';s.ft=k.e}
  const stop=s.hit?s.en:s.sl;
  if(s.d>0?k.l<=stop:k.h>=stop){if(s.hit)fin(s,k.e);else{s.st='sl';s.et=k.e;s.rs=-1;s.pp=-s.pip.slp}break}
  for(let j=s.hit;j<3;j++){if(s.d>0?k.h>=s.tps[j]:k.l<=s.tps[j])s.hit=j+1;else break}
  if(s.hit===3){fin(s,k.e);break}}
 if(s.st==='pend'&&now-s.t>c.exp){s.st='nf';s.et=s.t+c.exp;s.rs=0}
 else if(s.st==='open'&&now-(s.ft||s.t)>c.exp){const ex=(s.ft||s.t)+c.exp;
  if(s.hit)fin(s,ex);else{const pk=M.find(k=>k.e>=ex),px=pk?pk.c:live;s.st='exp';s.et=ex;s.pp=Math.round(s.d*(px-s.en)/PV);s.rs=Math.round(s.pp/s.pip.slp*10)/10}}}
function analyze(y,D,now,SG){const c=CF[y],H=D[c.bi].filter(x=>x.e<now),M=D[c.ei].filter(x=>x.e<now),live=D[0][D[0].length-1].c,
 cl=H.map(x=>x.c),e50=ema(cl,50),e200=ema(cl,200),n=cl.length-1,bias=(e50[n]>e200[n]&&cl[n]>e200[n])?1:(e50[n]<e200[n]&&cl[n]<e200[n])?-1:0,lv=levels(H),aE=atr(M,14),tol=.25*aE;
 SG.filter(s=>s.y===y).forEach(s=>track(M,live,now,c,s));
 let done=false;
 if(bias)for(const k of [M[M.length-2],M[M.length-1]]){if(!k||done)break;for(const L of lv){const en=k.c;let sl;
  if(bias>0&&!L.a&&k.l<=L.p+tol&&k.l>=L.p-1.5*aE&&k.c>L.p&&k.c>k.o)sl=Math.min(k.l,L.p)-.3*aE;
  else if(bias<0&&L.a&&k.h>=L.p-tol&&k.h<=L.p+1.5*aE&&k.c<L.p&&k.c<k.o)sl=Math.max(k.h,L.p)+.3*aE;else continue;
  if(SG.some(s=>s.y===y&&s.d===bias&&s.k!=='plan'&&Math.abs(s.lv-L.p)<aE&&now-s.t<c.exp/2))continue;
  if(SG.some(q=>q.k==='plan'&&q.y===y&&q.d===bias&&Math.abs(q.lv-L.p)<aE&&q.st!=='nf'&&q.st!=='cx'&&now-q.t<c.exp))continue;
  const T=tg(en,bias,sl);if(!T)continue;
  SG.push(mkr({k:'sig',y,rr:c.rr,d:bias,en:+en.toFixed(2),...T,lv:+L.p.toFixed(2)},live,M,now));done=true;break}}
 const ah=atr(H,14),sp=lv.filter(l=>!l.a&&l.p<live).sort((a,b)=>b.p-a.p)[0],rs=lv.filter(l=>l.a&&l.p>live).sort((a,b)=>a.p-b.p)[0],plans=[];
 if(sp&&bias>=0){const T=tg(sp.p,1,sp.p-.6*ah);if(T)plans.push({d:1,en:+sp.p.toFixed(2),...T})}
 if(rs&&bias<=0){const T=tg(rs.p,-1,rs.p+.6*ah);if(T)plans.push({d:-1,en:+rs.p.toFixed(2),...T})}
 for(const p of plans){if(Math.abs(p.en-live)>PLM[y])continue;if(SG.some(q=>q.k==='plan'&&q.y===y&&q.d===p.d&&Math.abs(q.lv-p.en)<aE&&(q.st==='pend'||q.st==='open'||now-q.t<c.exp)))continue;
  SG.push(mkr({k:'plan',y,rr:c.rr,...p,lv:p.en},live,M,now))}
 return{bias,plans,sup:sp&&+sp.p.toFixed(2),res:rs&&+rs.p.toFixed(2)}}
const db=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{signals:[]};db.signals=db.signals||[];
const before=JSON.stringify(db.signals),{src,D}=await load(),now=Date.now(),S={};
for(const y of Object.keys(CF))S[y]=analyze(y,D,now,db.signals);
const changed=JSON.stringify(db.signals)!==before;
if(changed||!db.at||now-db.at>9e5){db.at=now;db.src=src;{const dk=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date(now));db.since=db.since||dk;db.days=db.days||{};const dd=db.days[dk]=db.days[dk]||{n:0};dd.n++;dd.last=now}db.state={px:D[0][D[0].length-1].c,S};fs.mkdirSync('data',{recursive:true});fs.writeFileSync(FILE,JSON.stringify(db));console.log('data ditulis. sinyal total:',db.signals.length,'sumber:',src)}
else console.log('tidak ada perubahan, sumber:',src);
