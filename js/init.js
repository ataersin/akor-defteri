document.addEventListener('click',e=>{const b=e.target.closest('.bandbtn');if(b)setBand(!BANDON);});setBand(BANDON);
render();route();
// Bulut eşitleme: buluttaki daha yeni şarkıları al, bu cihazdakileri buluta yükle.
// db arayüzü: collection('songs').get() → {docs:[{id,data()}]}, doc('songs/'+id).set(v) / .delete()
async function cloudSync(db){DB=db;
 const to=setTimeout(()=>$('saved').textContent='Bulut yanıt vermiyor; bu cihazda kaydediliyor',10000);
 try{const qs=await db.collection('songs').get();clearTimeout(to);let ch=false;const old=new Set();
  qs.docs.forEach(d=>{const v=d.data();if(!v)return;
   if(v.deleted){const loc=SONGS[d.id];if(loc&&(+loc.updated||0)<=(+v.updated||0)){delete SONGS[d.id];ch=true;}else if(loc)old.add(d.id);return}
   if(!Array.isArray(v.ev))old.add(d.id);const loc=SONGS[d.id];if(!loc||(+v.updated||0)>(+loc.updated||0)){SONGS[d.id]=fromDoc(d.id,v);ch=true;}});
  const ids=new Set(qs.docs.map(d=>d.id));for(const s of Object.values(SONGS))if(!ids.has(s.id)||old.has(s.id))await push(s);
  if(!Object.keys(SONGS).length)newSong('Yeni şarkı 1');
  local();if(ch){if(!SONGS[CUR]){CUR=Object.keys(SONGS)[0];SEL=0;SSEL=0;U=[];}render();if(!$('pageS').hidden)renderSolo();}$('saved').textContent='Kaydedildi · tüm cihazlarında';}
 catch(e){clearTimeout(to);DB=null;$('saved').textContent='Bulut hatası: bu cihazda kaydedildi';console.warn(e);}}
if(window.claude&&typeof window.claude.use=='function'){
 window.claude.use('sample').then(s=>{if(s){SAMPLE=s;$('aibox').hidden=false;$('sask').hidden=false;}}).catch(()=>{});
 window.claude.use('db').then(db=>{if(db)cloudSync(db);}).catch(()=>{});}
else if(typeof startSupabase=='function')startSupabase();
