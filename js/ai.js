const TEACH='Sen deneyimli, sıcak ve net bir caz gitar hocasısın (Jim Hall, Pat Martino, Önder Focan okulundan). Öğrencin Türk ezgileriyle caz armonisini birleştirmeyi seviyor, bossa novadan sıkıldı.';
async function askJSON(prompt){if(typeof SAMPLE.json=='function')return await SAMPLE.json(prompt,{cache:false});
 const r=await SAMPLE(prompt,{cache:false});const mm=String(r.text||'').match(/\{[\s\S]*\}/);return JSON.parse(mm?mm[0]:'{}');}
async function askClaude(){if(!SAMPLE)return;const i=SEL,p=prevOf(i),n=nextOf(i),c=gi(i),F=firstOf();
 const btn=$('ask');btn.disabled=true;$('aiout').textContent='Claude düşünüyor…';$('ai').innerHTML='';
 const prompt=TEACH+'\nTon: '+N[K().t]+' '+MN[K().m]+'. Ölçü 4/4. Şema (her ölçü 4 vuruş, "/" önceki akor devam ediyor, [*] üzerinde çalışılan vuruş): '+chart(i)+'\n'+
 'Hedef: '+where(i)+'. '+(p?'Önceki akor: '+nm(p.c)+'. ':'Önceki akor yok. ')+(n?'Sonraki akor: '+nm(n.c)+'. ':'Sonraki akor yok. ')+(F?'Şarkının ilk akoru: '+nm(F.c)+'. ':'')+(c?'Orada şu an '+nm(c)+' var: yerine geçecek alternatifler öner. ':'Orası boş: oraya gelecek akoru öner. ')+'\n'+
 'İstenen his: '+($('mood').value.trim().slice(0,120)||'serbest, caz')+'\n'+
 '3 ya da 4 öneri ver. Biri güvenli, biri şaşırtıcı ama iyi tınlayan, '+(F&&!n?'biri şarkıyı başa (ilk akora) geri götüren, ':'')+'gerekirse biri yeni bir tona kapı açan. Her öneri 1 ile 3 akorluk kısa bir dizi; ilk akor [*] vuruşuna gelir, diğerleri 2’şer vuruş arayla. Şarkıda zaten çok olan hamleleri tekrar etme.\n'+
 'Kökler yalnızca: '+N.join(',')+'\nTipler yalnızca: '+Object.keys(Q).join(',')+'\n'+
 'Yalnızca şu JSON’u döndür: {"oneriler":[{"etiket":"Güvenli|Sürpriz|Başa dön|Yeni kapı","akorlar":[{"kok":"D","tip":"m9"}],"neden":"Türkçe, en fazla 20 kelime, teori adıyla","sonra":"Türkçe, en fazla 16 kelime: bu akora gidersen seni nereye götürür"}]}';
 try{const v=await askJSON(prompt);
  const list=(v&&Array.isArray(v.oneriler)?v.oneriler:[]).slice(0,4).map(o=>{const seq=(Array.isArray(o.akorlar)?o.akorlar:[]).slice(0,3).map(a=>({r:AL[String(a.kok||'').trim()],q:String(a.tip||'').trim()})).filter(a=>a.r!=null&&Q[a.q]);
   return seq.length?{seq,ai:1,tg:'Claude · '+String(o.etiket||'öneri').slice(0,20),why:String(o.neden||'').slice(0,200),next:String(o.sonra||'').slice(0,160)||null}:null}).filter(Boolean);
  if(!list.length)throw {code:'bad'};
  if(SEL!==i)return;AI=list;$('ai').innerHTML=AI.map((x,k)=>rowHTML(x,'a',k)).join('');$('aiout').textContent='';}
 catch(e){const code=e&&e.code;if(code=='not_granted'){$('aibox').hidden=true;$('sask').hidden=true;}else $('aiout').textContent=code=='rate_limited'?'Biraz yoğun, birazdan tekrar dene.':'Öneri alınamadı, tekrar dene.';}
 finally{btn.disabled=false;}}
$('ask').onclick=askClaude;
