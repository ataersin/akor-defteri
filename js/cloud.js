// Supabase bulut kayıt: e-postaya gelen bağlantıyla giriş, şarkılar `songs` tablosunda (supabase/schema.sql).
// Ayarlar js/config.js içinde; boşsa uygulama yalnızca bu cihazda kaydeder.
const SUPA_JS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js';
let SUPA=null;const CLOUD={user:null,sent:'',err:''};
const supaReady=()=>typeof SUPABASE_URL=='string'&&!!SUPABASE_URL&&typeof SUPABASE_ANON_KEY=='string'&&!!SUPABASE_ANON_KEY;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('yüklenemedi'));document.head.appendChild(s);});}

// init.js'teki cloudSync'in beklediği arayüz (claude.ai db ile aynı biçim).
function supaDB(c){return{
 collection:()=>({get:async()=>{const{data,error}=await c.from('songs').select('id,doc');if(error)throw error;return{docs:data.map(r=>({id:r.id,data:()=>r.doc}))};}}),
 doc:path=>{const id=path.split('/').pop();return{
  set:async v=>{const{error}=await c.from('songs').upsert({id,doc:v,updated:+v.updated||0},{onConflict:'user_id,id'});if(error)throw error;},
  delete:async()=>{const{error}=await c.from('songs').delete().eq('id',id);if(error)throw error;}};}};}

function renderCloud(){const el=$('cloud');if(!el)return;let h='';
 if(!supaReady())h='<div class="sub" style="font-size:12px">Kapalı: şarkılar yalnızca bu cihazda. Supabase ayarları (js/config.js) girilince telefon ve bilgisayar aynı şarkıları görür.</div>';
 else if(CLOUD.user)h=`<div class="sub" style="font-size:12px;margin-bottom:6px">Giriş yapıldı: <b style="color:var(--ink)">${esc(CLOUD.user.email||'')}</b>. Şarkıların tüm cihazlarında.</div><div class="bar" style="margin-top:0"><button id="cloudsync">Şimdi eşitle</button><button id="cloudout">Çıkış yap</button></div>`;
 else h=`<div class="sub" style="font-size:12px;margin-bottom:6px">Telefonda ve bilgisayarda aynı e-postayla gir; şarkıların ikisinde de olur. Şifre yok: e-postana giriş bağlantısı gelir.</div>
  <div class="bar" style="margin-top:0"><input id="cloudmail" type="email" autocomplete="email" inputmode="email" placeholder="e-posta adresin" aria-label="E-posta" style="flex:1;min-width:0"><button id="cloudin">Bağlantı gönder</button></div>`
  +(CLOUD.sent?`<div class="sub" style="font-size:12px;margin-top:6px">${esc(CLOUD.sent)} adresine bağlantı gönderildi. Bu cihazda e-postayı açıp bağlantıya dokun.</div>`:'');
 if(CLOUD.err)h+=`<div class="sub" style="font-size:12px;margin-top:6px;color:var(--red)">${esc(CLOUD.err)}</div>`;
 el.innerHTML=h;}

async function startSupabase(){renderCloud();if(!supaReady())return;
 try{await loadScript(SUPA_JS);}catch(e){CLOUD.err='Bulut kütüphanesi yüklenemedi (internet bağlantısı?). Bu cihazda kaydediliyor.';renderCloud();return}
 SUPA=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 SUPA.auth.onAuthStateChange((ev,session)=>{const u=session&&session.user,was=CLOUD.user&&CLOUD.user.id;CLOUD.user=u||null;CLOUD.err='';
  if(u)CLOUD.sent='';renderCloud();
  // Supabase, bu geri çağırmanın içinde başka Supabase çağrısı beklenmesini önermiyor: bir tur sonra eşitle.
  if(u&&u.id!==was)setTimeout(()=>cloudSync(supaDB(SUPA)),0);
  if(!u&&was){DB=null;$('saved').textContent='Bu cihazda kaydedildi';}
  if(ev=='SIGNED_IN'&&/access_token|error_description/.test(location.hash))history.replaceState(null,'',location.pathname+'#akorlar');});}

document.addEventListener('click',async e=>{const t=e.target.closest('#cloudin,#cloudout,#cloudsync');if(!t||!SUPA)return;
 if(t.id=='cloudin'){const m=$('cloudmail').value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)){CLOUD.err='Geçerli bir e-posta yaz.';renderCloud();return}
  t.disabled=true;const{error}=await SUPA.auth.signInWithOtp({email:m,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error){CLOUD.err=error.status==429?'Çok sık denendi; bir dakika sonra tekrar dene.':'Gönderilemedi: '+error.message;CLOUD.sent='';}else{CLOUD.err='';CLOUD.sent=m;}renderCloud();}
 if(t.id=='cloudout'){await SUPA.auth.signOut();CLOUD.user=null;renderCloud();}
 if(t.id=='cloudsync'){$('saved').textContent='Eşitleniyor…';cloudSync(supaDB(SUPA));}});
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target&&e.target.id=='cloudmail'){const b=$('cloudin');if(b)b.click();}});
