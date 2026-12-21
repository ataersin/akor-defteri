const N=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const AL={'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11};
const ION=[0,2,4,5,7,9,11],MIX=[0,2,4,5,7,9,10],DOR=[0,2,3,5,7,9,10],ALT=[0,1,3,4,6,8,10],HW=[0,1,3,4,6,7,9,10];
const Q={
'maj7':{l:'maj7',iv:[0,4,7,11],f:'maj',E:[0,null,1,1,0,null],A:[null,0,2,1,2,null],D:[null,null,0,2,2,2],s:ION,sn:'İyonyen (majör dizi)',d:'sade, dinlenmiş'},
'maj9':{l:'maj9',iv:[0,4,7,11,14],f:'maj',E:[0,null,1,-1,0,null],A:[null,0,-1,1,0,null],s:ION,sn:'İyonyen (majör dizi)',d:'yumuşak, dolgun'},
'6':{l:'6',iv:[0,4,7,9],f:'maj',E:[0,null,-1,1,0,null],D:[null,null,0,2,0,2],s:ION,sn:'İyonyen (majör dizi)',d:'eski usul swing, sıcak'},
'6/9':{l:'6/9',iv:[0,4,7,9,14],f:'maj',A:[null,0,-1,-1,0,0],s:ION,sn:'Majör pentatonik',d:'havada, kapanış rengi'},
'maj':{l:'',iv:[0,4,7],f:'maj',E:[0,2,2,1,0,0],A:[null,0,2,2,2,0],s:ION,sn:'İyonyen (majör dizi)',d:'sade majör üçlü'},
'm':{l:'m',iv:[0,3,7],f:'min',E:[0,2,2,0,0,0],A:[null,0,2,2,1,0],s:DOR,sn:'Doryen',d:'sade minör üçlü'},
'maj7#11':{l:'maj7#11',iv:[0,4,7,11,18],f:'maj',E:[0,null,1,1,-1,null],s:[0,2,4,6,7,9,11],sn:'Lidyen',d:'Lidyen, rüya gibi'},
'7':{l:'7',iv:[0,4,7,10],f:'dom',E:[0,null,0,1,0,null],A:[null,0,2,0,2,null],D:[null,null,0,2,1,2],s:MIX,sn:'Miksolidyen',d:'sade dominant'},
'9':{l:'9',iv:[0,4,7,10,14],f:'dom',A:[null,0,-1,0,0,null],s:MIX,sn:'Miksolidyen',d:'funky, yumuşak gerilim'},
'13':{l:'13',iv:[0,4,7,10,14,21],f:'dom',E:[0,null,0,1,2,2],A:[null,0,-1,0,0,2],s:MIX,sn:'Miksolidyen',d:'parlak, swing'},
'7sus4':{l:'7sus4',iv:[0,5,7,10],f:'dom',E:[0,null,0,2,0,null],s:MIX,sn:'Miksolidyen (3lü yerine 4lü)',d:'askıda, çözülmeyi bekler'},
'9sus4':{l:'9sus4',iv:[0,5,7,10,14],f:'dom',E:[0,null,0,-1,-2,null],A:[null,0,0,0,0,0],s:MIX,sn:'Miksolidyen',d:'modal, yumuşak askı (Herbie)'},
'7b9':{l:'7b9',iv:[0,4,7,10,13],f:'dom',E:[0,null,0,1,0,1],A:[null,0,-1,0,-1,null],s:[0,1,4,5,7,8,10],sn:'Hicaz (Frijyen dominant)',d:'Hicaz, karanlık gerilim'},
'13b9':{l:'13b9',iv:[0,4,7,10,13,21],f:'dom',E:[0,null,0,1,2,1],s:HW,sn:'Yarım-tam azaltılmış',d:'hem tatlı hem acı'},
'7#9':{l:'7#9',iv:[0,4,7,10,15],f:'dom',E:[0,null,0,1,0,3],A:[null,0,-1,0,1,null],s:ALT,sn:'Altere dizi',d:'blues, Hendrix'},
'7alt':{l:'7(b9b13)',iv:[0,4,8,10,13],f:'dom',A:[null,0,-1,0,-1,1],s:ALT,sn:'Altere dizi',d:'en gergin, modern'},
'7#11':{l:'7#11',iv:[0,4,7,10,18],f:'dom',E:[0,null,0,1,-1,null],A:[null,0,1,0,2,null],s:[0,2,4,6,7,9,10],sn:'Lidyen dominant',d:'açık, havalı (A Train)'},
'7#5':{l:'7#5',iv:[0,4,8,10],f:'dom',E:[0,null,0,1,1,null],A:[null,0,null,0,2,1],s:[0,2,4,6,8,10],sn:'Tam ses dizisi',d:'artık beşli, yukarı iter'},
'm7':{l:'m7',iv:[0,3,7,10],f:'min',E:[0,null,0,0,0,null],A:[null,0,2,0,1,null],D:[null,null,0,2,1,1],s:DOR,sn:'Doryen',d:'sade minör'},
'm9':{l:'m9',iv:[0,3,7,10,14],f:'min',E:[0,null,0,0,0,2],A:[null,0,-2,0,0,0],s:DOR,sn:'Doryen',d:'yumuşak, sıcak'},
'm11':{l:'m11',iv:[0,3,7,10,17],f:'min',E:[0,null,0,0,-2,null],A:[null,0,0,0,1,0],s:DOR,sn:'Doryen',d:'açık, dörtlülerle (quartal)'},
'm6':{l:'m6',iv:[0,3,7,9],f:'min',E:[0,null,-1,0,0,null],A:[null,0,-2,-1,1,null],D:[null,null,0,2,0,1],s:[0,2,3,5,7,9,11],sn:'Melodik minör',d:'melodik minör, hüzünlü'},
'm6/9':{l:'m6/9',iv:[0,3,7,9,14],f:'min',E:[0,null,-1,0,0,2],s:DOR,sn:'Doryen',d:'minörde kapanış'},
'm(maj7)':{l:'m(maj7)',iv:[0,3,7,11],f:'min',E:[0,null,1,0,0,null],A:[null,0,2,1,1,null],D:[null,null,0,2,2,1],s:[0,2,3,5,7,9,11],sn:'Melodik minör',d:'film noir, gerilimli'},
'm7b5':{l:'m7b5',iv:[0,3,6,10],f:'hd',E:[0,null,0,0,-1,null],A:[null,0,1,0,1,null],D:[null,null,0,1,1,1],s:[0,1,3,5,6,8,10],sn:'Lokriyen',d:'yarım azaltılmış'},
'dim7':{l:'dim7',iv:[0,3,6,9],f:'dim',E:[0,null,-1,0,-1,null],A:[null,0,1,-1,1,null],D:[null,null,0,1,0,1],s:[0,2,3,5,6,8,9,11],sn:'Tam-yarım azaltılmış',d:'simetrik geçiş'}
};
const FAMQ={maj:['maj7','maj9','6','6/9','maj7#11'],min:['m7','m9','m11','m6','m6/9','m(maj7)'],dom:['7','9','13','7b9','13b9','7#9','7alt','7#11','7#5','9sus4','7sus4'],hd:['m7b5'],dim:['dim7']};
const OPEN={'5:maj7':[1,null,2,2,1,0]};
const OS=[40,45,50,55,59,64],MAXF=19;
const DEG=['I','bII','II','bIII','III','IV','#IV','V','bVI','VI','bVII','VII'];
const DIA={maj:[[0,'maj'],[2,'min'],[4,'min'],[5,'maj'],[7,'dom'],[9,'min'],[11,'hd']],min:[[0,'min'],[2,'hd'],[3,'maj'],[5,'min'],[7,'dom'],[8,'maj'],[10,'dom']]};
const DQ={maj:['maj7','m7','m7','maj7','7','m7','m7b5'],min:['m9','m7b5','maj7','m7','7b9','maj7','7']};
const ROLE={maj:['Tonik: ev','ii: ii–V’yi başlatır','iii: toniğe yakın renk','IV: subdominant, açılır','V: dominant, eve çeker','vi: relatif minör, tonik yerine geçer','viiø: V gibi davranır'],
min:['i: tonik, ev','iiø: minör ii–V’yi başlatır','bIII: relatif majör','iv: subdominant, hüzünlü','V: dominant, i’ye çeker','bVI: rüya gibi, iv ile kardeş','bVII: majöre kayan renk']};
const MN={maj:'majör',min:'minör'};
const rep=(s,n)=>Array(n).fill(s).join('|');
const STD=[
['Autumn Leaves','7min','Cm7|F7|Bbmaj7|Ebmaj7|Am7b5|D7b9|Gm6|Gm6|Cm7|F7|Bbmaj7|Ebmaj7|Am7b5|D7b9|Gm6|Gm6|Am7b5|D7b9|Gm6|Gm6|Cm7|F7|Bbmaj7|Ebmaj7|Am7b5|D7b9|Gm7 C7|Fm7 Bb7|Ebmaj7|Am7b5 D7b9|Gm6|Gm6'],
['Blue Bossa','0min','Cm7|Cm7|Fm7|Fm7|Dm7b5|G7b9|Cm7|Cm7|Ebm7|Ab7|Dbmaj7|Dbmaj7|Dm7b5|G7b9|Cm7|Dm7b5 G7b9'],
['Fly Me to the Moon (ilk 16)','0maj','Am7|Dm7|G7|Cmaj7 C7|Fmaj7|Bm7b5|E7b9|Am7 A7|Dm7|G7|Cmaj7|Am7|Dm7|G7|Cmaj7|Bm7b5 E7b9'],
['All the Things You Are','8maj','Fm7|Bbm7|Eb7|Abmaj7|Dbmaj7|G7|Cmaj7|Cmaj7|Cm7|Fm7|Bb7|Ebmaj7|Abmaj7|Am7 D7|Gmaj7|Gmaj7|Am7|D7|Gmaj7|Gmaj7|F#m7b5|B7|Emaj7|C7#5|Fm7|Bbm7|Eb7|Abmaj7|Dbmaj7|Dbm7|Cm7|Bdim7|Bbm7|Eb7|Abmaj7|Gm7b5 C7b9'],
['Summertime','9min','Am6|Bm7b5 E7b9|Am6|Am6|Dm7|Dm7|Bm7b5|E7b9|Am6|Bm7b5 E7b9|Am6|A7|Dm7 G7|Cmaj7 Fmaj7|Bm7b5 E7b9|Am6'],
['Take the A Train','0maj',(()=>{const A='Cmaj7|Cmaj7|D7#11|D7#11|Dm7|G7|Cmaj7|Dm7 G7';return [A,A,'Fmaj7|Fmaj7|Fmaj7|Fmaj7|D7|D7|Dm7|G7',A].join('|')})()],
['Satin Doll','0maj',(()=>{const A='Dm7 G7|Dm7 G7|Em7 A7|Em7 A7|Am7 D7|Abm7 Db7|Cmaj7|Cmaj7';return [A,A,'Gm7|C7|Fmaj7|Fmaj7|Am7|D7|Dm7|G7',A].join('|')})()],
['Misty','3maj','Ebmaj7|Bbm7 Eb7|Abmaj7|Abm7 Db7|Ebmaj7 Cm7|Fm7 Bb7|Gm7 C7|Fm7 Bb7|Ebmaj7|Bbm7 Eb7|Abmaj7|Abm7 Db7|Ebmaj7 Cm7|Fm7 Bb7|Eb6|Eb6|Bbm7|Eb7|Abmaj7|Abmaj7|Am7|D7|Fm7|Bb7|Ebmaj7|Bbm7 Eb7|Abmaj7|Abm7 Db7|Ebmaj7 Cm7|Fm7 Bb7|Eb6|Eb6'],
['So What','2min',[rep('Dm7',16),rep('Ebm7',8),rep('Dm7',8)].join('|')],
['F blues (caz blues)','5maj','F7|Bb7|F7|Cm7 F7|Bb7|Bdim7|F7|Am7b5 D7b9|Gm7|C7|F7 D7b9|Gm7 C7'],
['Mr. P.C. (minör blues)','0min','Cm7|Cm7|Cm7|Cm7|Fm7|Fm7|Cm7|Cm7|Ab7|G7b9|Cm7|Dm7b5 G7b9'],
['I Got Rhythm (rhythm changes)','10maj',(()=>{const A='Bb6 G7|Cm7 F7|Bb6 G7|Cm7 F7|Bb7|Eb6 Edim7|Bb6 F7|Bb6';return [A,A,'D7|D7|G7|G7|C7|C7|F7|F7',A].join('|')})()],
['The Girl from Ipanema','5maj',(()=>{const A='Fmaj7|Fmaj7|G7|G7|Gm7|Gb7|Fmaj7|Gb7';return [A,A,'Gbmaj7|Gbmaj7|B7|B7|F#m7|F#m7|D7|D7|Gm7|Gm7|Eb7|Eb7|Am7|D7b9|Gm7|C7b9',A].join('|')})()],
['Solar','0min','Cm(maj7)|Cm(maj7)|Gm7|C7|Fmaj7|Fmaj7|Fm7|Bb7|Ebmaj7|Ebm7 Ab7|Dbmaj7|Dm7b5 G7b9'],
['Tune Up','2maj','Em7|A7|Dmaj7|Dmaj7|Dm7|G7|Cmaj7|Cmaj7|Cm7|F7|Bbmaj7|Eb7|Em7|A7|Dmaj7|Em7 A7'],
['Cantaloupe Island','5min',[rep('Fm7',4),rep('Db7',4),rep('Dm7',4),rep('Fm7',4)].join('|')],
['There Will Never Be Another You','3maj','Ebmaj7|Ebmaj7|Dm7b5|G7b9|Cm7|Cm7|Bbm7|Eb7|Abmaj7|Db7|Ebmaj7|Cm7|F7|F7|Fm7|Bb7|Ebmaj7|Ebmaj7|Dm7b5|G7b9|Cm7|Cm7|Bbm7|Eb7|Abmaj7|Db7|Ebmaj7|Cm7|Fm7|Bb7|Eb6|Fm7 Bb7'],
['Just Friends','7maj','Cmaj7|Cmaj7|Cm7|F7|Gmaj7|Gmaj7|Bbm7|Eb7|Am7|D7|Bm7|E7|A7|A7|Am7|D7|Cmaj7|Cmaj7|Cm7|F7|Gmaj7|Gmaj7|Bbm7|Eb7|Am7|D7|Bm7|E7|Am7|D7|Gmaj7|Am7 D7'],
['My Funny Valentine (A bölümü)','0min','Cm7|Cm(maj7)|Cm7|Cm6|Abmaj7|Fm7|Dm7b5|G7b9|Cm7|Cm(maj7)|Cm7|Cm6|Abmaj7|Fm7|Dm7b5|G7b9'],
['Caravan (Hicaz rengi)','5min',(()=>{const A=rep('C7b9',12)+'|'+rep('Fm6',4);return [A,A,rep('F7',4)+'|'+rep('Bb7',4)+'|'+rep('Eb7',4)+'|Ab6|Ab6|G7b9|C7b9',A].join('|')})()]
];
const START='Am9|Bm7b5|E7#9|Dm9|C#7#9|Fmaj7|Bm7b5|E7#9|Am9|Am(maj7)|Am7|Am6';
const $=id=>document.getElementById(id);
const md=n=>((n%12)+12)%12;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let SONGS={},CUR=null,SEL=0,MODE='slot',MOVE=null,PLAY=-1,U=[],G=[],QP=[],AI=[],timer=null,ctx=null,OUT=null,KC={},ACT=[],DB=null,SAMPLE=null,dbt=null,writing=false,again=null,BPR=2,dragFrom=null,dragged=false;
const song=()=>SONGS[CUR];
const K=()=>song().K,B=()=>song().B;
const NF=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];let GKEY=null;
function isFlat(k){return !k||(k.m=='maj'?![7,2,9,4,11,6].includes(k.t):![4,11,6,1,8,3].includes(k.t));}
const nn=p=>(isFlat(GKEY||(CUR&&SONGS[CUR]?SONGS[CUR].K:null))?NF:N)[md(p)];
const nm=c=>nn(c.r)+Q[c.q].l;
const fam=c=>Q[c.q].f;
const itm=(seq,why)=>({seq:seq.map(([a,b])=>({r:md(a),q:b})),why});
const EB=()=>[null,null,null,null];
function parseChart(str){return str.split('|').map(b=>{const t=b.trim().split(/\s+/).filter(Boolean),bar=EB(),pos=t.length==1?[0]:t.length==2?[0,2]:t.length==3?[0,1,2]:[0,1,2,3];
 t.slice(0,4).forEach((x,k)=>{const m=x.match(/^([A-G](?:#|b)?)(.+)$/);if(m&&AL[m[1]]!=null&&Q[m[2]])bar[pos[k]]={r:AL[m[1]],q:m[2]};});return bar;});}

function voicings(c){const d=Q[c.q],out=[],seen={};const o=OPEN[c.r+':'+c.q];
 const push=fr=>{const k=fr.join(',');if(seen[k])return;if(o&&fr!==o&&fr.slice(0,5).join(',')==o.slice(0,5).join(','))return;seen[k]=1;out.push(fr);};
 if(o)push(o);
 [[4,d.E],[9,d.A],[2,d.D]].forEach(([p,sh])=>{if(!sh)return;const r0=md(c.r-p);
  for(const r of [r0,r0+12,r0+24]){const fr=sh.map(x=>x==null?null:r+x);if(fr.some(x=>x!=null&&(x<0||x>MAXF)))continue;push(fr);}});
 return out.sort((a,b)=>posN(a)-posN(b));}
function posN(fr){const p=fr.filter(x=>x!=null&&x>0);return p.length?Math.min(...p):0;}
function posL(fr){const p=fr.filter(x=>x!=null);if(p.includes(0)&&Math.max(...p)<=4)return 'Açık pozisyon';const i=fr.findIndex(x=>x!=null);return fr[i]+'. perde · '+['6.','5.','4.'][i]+' telde kök';}
function defV(c){const o=OPEN[c.r+':'+c.q];if(o)return o;const v=voicings(c);if(!v.length)return [null,null,null,null,null,null];
 return v.slice().sort((a,b)=>Math.abs(posN(a)-5)-Math.abs(posN(b)-5))[0];}
const getF=c=>c.f||defV(c);
function roman(c,k){k=k||K();const i=md(c.r-k.t);let s=DEG[i];const f=fam(c);
 if(f=='min'||f=='hd'||f=='dim')s=s.replace(/[IV]+/,m=>m.toLowerCase());
 if(f=='hd')s+='ø';if(f=='dim')s+='°';if(f=='dom')s+='7';return s;}
function dia(c,m,t){return DIA[m].findIndex(([i,f])=>md(t+i)==c.r&&f==fam(c));}
function diaAt(x){const k=K(),i=DIA[k.m].findIndex(([d])=>md(k.t+d)==x);return i<0?null:{r:x,q:DQ[k.m][i]};}
function func(c){const k=K(),j=dia(c,k.m,k.t);if(j>=0)return ROLE[k.m][j];
 if(fam(c)=='dom'){const a=diaAt(md(c.r+5));if(a)return 'İkincil dominant: '+nm(a)+' akoruna çeker';
  const b=diaAt(md(c.r-1));if(b)return 'Tritone sub: '+nm(b)+' akoruna yarım ses iner';}
 const om=k.m=='maj'?'min':'maj';if(dia(c,om,k.t)>=0)return 'Paralel '+MN[om]+' tondan ödünç (modal interchange)';
 return 'Kromatik renk: tonun dışında';}
function hint(c){const r=c.r,f=fam(c);
 if(f=='dom')return 'Sonra: '+N[md(r+5)]+' akoruna çekilir (V → I). Oraya gitmezsen aldatmaca olur.';
 if(f=='hd')return 'Sonra: '+N[md(r+5)]+'7b9 bekler, minör ii–V’nin ilk yarısı.';
 if(f=='min')return 'Sonra: '+N[md(r+5)]+'7 gelirse ii–V olur; burada kalırsan modal bir dinlenme.';
 if(f=='maj')return 'Sonra: dinlenme noktası. '+N[md(r+5)]+'maj7 (IV) ya da '+N[md(r+9)]+'m7 (vi) ile açılabilirsin.';
 return 'Sonra: yarım ses yukarı, '+N[md(r+1)]+' akoruna çözülmek ister.';}
