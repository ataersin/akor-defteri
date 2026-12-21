let FB=[null,null,null,null,null,null],FBW=0,FBR=[];
function identify(fr){const ms=fr.map((v,i)=>v==null?null:OS[i]+v).filter(x=>x!=null);if(ms.length<2)return[];const pcs=[...new Set(ms.map(md))],bass=md(Math.min(...ms)),out=[];
 for(let r=0;r<12;r++)for(const q in Q){const req=[...new Set(Q[q].iv.map(md))];if(!pcs.every(p=>req.includes(md(p-r))))continue;const miss=req.filter(x=>!pcs.includes(md(r+x)));
  if(!miss.every(x=>x==7||x==0||(x==2&&Q[q].iv.includes(21))))continue;
  out.push({r,q,bass,miss,sc:(bass==r?0:4)+miss.length*1.2+(miss.includes(0)?2:0)+req.length*0.05});}
 out.sort((a,b)=>a.sc-b.sc);const seen=new Set(),best=out.length?out[0].sc:0;return out.filter(x=>{if(x.sc>best+3.5)return false;const k=x.r+':'+x.q;if(seen.has(k))return false;seen.add(k);return true}).slice(0,4);}
function fbLabel(x){return nm(x)+(x.bass!=x.r?'/'+N[x.bass]:'')+(x.miss.includes(0)?' (köksüz)':'')+(x.miss.includes(7)?' (5’siz)':'');}
function renderFB(){const s0=1,cols=Array.from({length:18},(_,k)=>k),L=34,FW=42,top=16,SP=24,W=L+cols.length*FW+4,H=top+SP*5+26,Y=q=>top+(5-q)*SP,X=k=>L+(k+0.5)*FW;let s='';
 [3,5,7,9,12,15,17].forEach(f=>{const k=cols.indexOf(f);if(k>0)s+=f==12?`<circle cx="${X(k)}" cy="${Y(4)+SP/2}" r="4" style="fill:var(--line)"/><circle cx="${X(k)}" cy="${Y(1)+SP/2}" r="4" style="fill:var(--line)"/>`:`<circle cx="${X(k)}" cy="${Y(2)+SP/2}" r="4" style="fill:var(--line)"/>`;});
 cols.forEach((f,k)=>{const xr=L+(k+1)*FW;s+=`<line x1="${xr}" y1="${top}" x2="${xr}" y2="${Y(0)}" style="stroke:var(--mute)" stroke-width="${k==0&&s0==1?5:k==0?3:1}"/>`;s+=`<text x="${X(k)}" y="${Y(0)+20}" text-anchor="middle" style="fill:var(--mute);font:11px Times New Roman">${f}</text>`;});
 for(let q=0;q<6;q++){s+=`<line x1="${L}" y1="${Y(q)}" x2="${W-4}" y2="${Y(q)}" style="stroke:var(--mute)" stroke-width="${0.6+q*0.25}"/>`;
  const mu=FB[q]==null;s+=`<g class="fbm" data-m="${q}" style="cursor:pointer"><rect x="0" y="${Y(q)-SP/2}" width="${L-2}" height="${SP}" fill="transparent"/><text x="${L-10}" y="${Y(q)+4}" text-anchor="end" style="fill:${mu?'var(--red)':'var(--mute)'};font:600 12px Times New Roman">${mu?'×':'EADGBe'[q]}</text></g>`;
  cols.forEach((f,k)=>{s+=`<rect class="fbc" data-s="${q}" data-f="${f}" x="${L+k*FW}" y="${Y(q)-SP/2}" width="${FW}" height="${SP}" fill="transparent" style="cursor:pointer"/>`;});
  const v=FB[q];if(v!=null){const k=cols.indexOf(v);if(k>=0){const nn=N[md(OS[q]+v)];s+=`<g style="pointer-events:none"><circle cx="${X(k)}" cy="${Y(q)}" r="10" style="fill:${v==0?'var(--card)':'var(--ink)'};stroke:var(--ink)" stroke-width="1.5"/><text x="${X(k)}" y="${Y(q)+3.5}" text-anchor="middle" style="fill:${v==0?'var(--ink)':'var(--card)'};font:600 9px Times New Roman">${nn}</text></g>`;}
   else s+=`<text x="${W-8}" y="${Y(q)+4}" text-anchor="end" style="fill:var(--red);font:11px Times New Roman">${v}. perde →</text>`;}}
 $('fb').innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="Akor girmek için gitar sapı">${s}</svg>`;
 const ms=FB.map((v,i)=>v==null?null:N[md(OS[i]+v)]);$('fbtxt').textContent='Basış (kalın E → ince e): '+FB.map(v=>v==null?'x':v).join(' ')+(ms.some(Boolean)?' · notalar: '+ms.filter(Boolean).join(' '):'');
 FBR=identify(FB);
 $('fbres').innerHTML=!FB.filter(v=>v!=null).length?'':FBR.length?`<div class="sub" style="margin-bottom:6px">Bu ${FBR.length>1?'şunlardan biri olabilir; en olası ilk sırada':'akor'}:</div>`+FBR.map((x,k)=>`<div class="row"><button class="pv" data-fbp="${k}"><b>${esc(fbLabel(x))}</b><i>${esc(roman(x)+' · '+func(x))}</i></button><button class="ad" data-fbk="${k}" aria-label="Seçili vuruşa koy">+</button></div>`).join(''):'<div class="sub">Bu notalarla tanıdığım bir akor yok. Bir nota daha ekle ya da bir teli değiştir.</div>';}
$('fb').onclick=e=>{const m=e.target.closest('.fbm');if(m){FB[+m.dataset.m]=null;renderFB();return}const c=e.target.closest('.fbc');if(!c)return;const q=+c.dataset.s,f=+c.dataset.f;FB[q]=FB[q]===f?null:f;renderFB();if(FB[q]!=null&&ensureCtx())note(OS[q]+f,ctx.currentTime+0.01,0.4);};
$('fbclear').onclick=()=>{FB=[null,null,null,null,null,null];renderFB();};
$('fbload').onclick=()=>{const c=gi(SEL);if(!c){msg('Önce şarkıda bir akor seç');return}FB=getF(c).slice();renderFB();const p=FB.filter(v=>v!=null&&v>0);if(p.length){const el=$('fb');el.scrollLeft=Math.max(0,(Math.min(...p)-2)*42);}strum(FB);};
$('fbres').onclick=e=>{const p=e.target.closest('[data-fbp]'),k=e.target.closest('[data-fbk]');if(p){strum(FB);return}if(!k)return;const x=FBR[+k.dataset.fbk];if(!x)return;snap();si(SEL,{r:x.r,q:x.q,f:FB.slice()});MODE='chord';dirty();render();strum(FB);msg(fbLabel(x)+' → '+where(SEL));};
renderFB();
