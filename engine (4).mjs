// ZHANG SIGNAL XAUUSD - mesin sinyal server. Dijalankan tiap 5 menit oleh GitHub Actions. Tanpa API key.
// Riwayat di data/signals.json hanya DITAMBAH dan DIPERBARUI statusnya, tidak pernah dihapus.
import fs from 'node:fs';
const FILE='data/signals.json',PV=0.1,SLMIN=50,TPMIN=[100,150,200],SLMAX=150; // 1 pip = $0,10 = 10 poin
const CF={scalp:{bi:1,ei:0,exp:72e5,rr:1.5},intra:{bi:2,ei:1,exp:864e5,rr:2},smc:{bi:2,ei:1,exp:864e5,rr:2}};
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
/*SMC-START*/
function smcSetups(H,M,now){
 var out={bias:0,eq:null,list:[]};if(H.length<60||M.length<80)return out;
 function pv(a,d){var hi=[],lo=[];for(var i=d;i<a.length-d;i++){var h=true,l=true;for(var j=1;j<=d;j++){if(!(a[i].h>a[i-j].h&&a[i].h>=a[i+j].h))h=false;if(!(a[i].l<a[i-j].l&&a[i].l<=a[i+j].l))l=false}if(h)hi.push({i:i,p:a[i].h});if(l)lo.push({i:i,p:a[i].l})}return{hi:hi,lo:lo}}
 var ph=pv(H,2),b=0;
 if(ph.hi.length>1&&ph.lo.length>1){var h1=ph.hi[ph.hi.length-1].p,h0=ph.hi[ph.hi.length-2].p,l1=ph.lo[ph.lo.length-1].p,l0=ph.lo[ph.lo.length-2].p;b=(h1>h0&&l1>l0)?1:(h1<h0&&l1<l0)?-1:0}
 var rg=H.slice(-48),hi=-1e9,lo=1e9;rg.forEach(function(x){if(x.h>hi)hi=x.h;if(x.l<lo)lo=x.l});out.bias=b;out.eq=(hi+lo)/2;
 var n=M.length,aE=0,pm=pv(M,3);for(var t=n-14;t<n;t++)aE+=Math.max(M[t].h-M[t].l,Math.abs(M[t].h-M[t-1].c),Math.abs(M[t].l-M[t-1].c));aE/=14;
 [1,-1].forEach(function(d){
  if(d===-b)return;var piv=d>0?pm.lo:pm.hi,got=false;
  for(var q=piv.length-1;q>=0&&!got;q--){var P=piv[q];if(P.i<n-70)break;
   var s=-1;for(var j=P.i+1;j<n-1;j++){var swp=d>0?M[j].l<P.p:M[j].h>P.p;if(swp){var back=d>0?(M[j].c>P.p||(M[j+1]&&M[j+1].c>P.p)):(M[j].c<P.p||(M[j+1]&&M[j+1].c<P.p));if(back)s=j;break}}
   if(s<0||s<n-32)continue;
   var lh=d>0?-1e9:1e9;for(var u=P.i;u<=s;u++){if(d>0){if(M[u].h>lh)lh=M[u].h}else if(M[u].l<lh)lh=M[u].l}
   var m=-1;for(var v=s+1;v<=Math.min(s+10,n-1);v++){if(d>0?M[v].c>lh:M[v].c<lh){if(Math.abs(M[v].c-M[v].o)>=.6*aE){m=v}break}}
   if(m<0)continue;
   var z=null,zl=0,zh=0,kf=-1;
   for(var k=s+1;k<=m;k++){if(k+1>n-1)break;if(d>0?M[k+1].l>M[k-1].h:M[k+1].h<M[k-1].l){z='FVG';zl=d>0?M[k-1].h:M[k+1].h;zh=d>0?M[k+1].l:M[k-1].l;kf=k+1;break}}
   if(!z){for(var o=m-1;o>=s;o--){if(d>0?M[o].c<M[o].o:M[o].c>M[o].o){z='OB';zl=M[o].l;zh=M[o].h;kf=m;break}}}
   if(!z)continue;
   var en=(zl+zh)/2,mit=false;for(var w=Math.max(m,kf)+1;w<n;w++){if(d>0?M[w].l<=en:M[w].h>=en){mit=true;break}}
   if(mit)continue;
   if(d>0?en>out.eq:en<out.eq)continue;
   var ex=d>0?Math.min(M[s].l,M[s+1]?M[s+1].l:M[s].l):Math.max(M[s].h,M[s+1]?M[s+1].h:M[s].h),hr=new Date(M[m].e).getUTCHours();
   out.list.push({d:d,en:en,ex:ex,lv:P.p,z:z,zl:zl,zh:zh,kz:(hr>=6&&hr<10)?'London':(hr>=11&&hr<15)?'New York':(hr>=23||hr<3)?'Asia':'',key:d+'|'+Math.round(P.p*10)+'|'+M[s].t,mt:M[m].e});got=true}});
 return out}
/*SMC-END*/
function analyze(y,D,now,SG){const c=CF[y],H=D[c.bi].filter(x=>x.e<now),M=D[c.ei].filter(x=>x.e<now),live=D[0][D[0].length-1].c,
 cl=H.map(x=>x.c),e50=ema(cl,50),e200=ema(cl,200),n=cl.length-1,bias=(e50[n]>e200[n]&&cl[n]>e200[n])?1:(e50[n]<e200[n]&&cl[n]<e200[n])?-1:0,lv=levels(H),aE=atr(M,14),tol=.25*aE;
 SG.filter(s=>s.y===y).forEach(s=>track(M,live,now,c,s));
 if(y==='smc'){const S=smcSetups(H,M,now);for(const x of S.list){if(Math.abs(x.en-live)>PLM.intra)continue;if(SG.some(q=>q.y===y&&q.key===x.key))continue;const sl0=x.d>0?x.ex-.3*aE:x.ex+.3*aE,T=tg(x.en,x.d,sl0);if(!T)continue;
  SG.push(mkr({k:'smc',y,key:x.key,rr:c.rr,d:x.d,en:+x.en.toFixed(2),...T,lv:+x.lv.toFixed(2),smc:{z:x.z,zl:+x.zl.toFixed(2),zh:+x.zh.toFixed(2),kz:x.kz}},live,M,now))}
  return{bias:S.bias,plans:[],eq:S.eq}}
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
