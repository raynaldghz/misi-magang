import './style.css';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL=import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY=import.meta.env.VITE_SUPABASE_ANON_KEY;
if(!SUPABASE_URL||!SUPABASE_ANON_KEY){
  document.body.innerHTML='<div style="padding:32px;font-family:system-ui"><h2>Konfigurasi Supabase belum ada</h2><p>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env</code> (lokal) atau Environment Variables di Vercel, lalu build ulang.</p></div>';
  throw new Error('Supabase env missing');
}
const supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);

// label kolom untuk tabel di layar sempit
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const today=()=>ymd(new Date());
const fmt=s=>s?pd(s).toLocaleDateString('id-ID',{day:'numeric',month:'short'}):'';
const safeUrl=u=>/^https:\/\//i.test(u||'')?u:'';
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);

const CATS={direct:'Finance langsung',adjacent:'Dekat Finance (analitis)',general:'Business/strategy analyst',backup:'Non-Finance (cadangan)'};
const CATW={direct:35,adjacent:26,general:17,backup:5};
const ST=[['incaran','Incaran'],['dilamar','Dilamar'],['tes','Tes/assessment'],['interview','Interview'],['offer','Offer'],['diterima','Diterima'],['ditolak','Ditolak'],['mundur','Mundur/ghosted']];
const STL=Object.fromEntries(ST);const ACTIVE=['dilamar','tes','interview'];
const RATES=[['analytical','Isi kerja analitis beneran',20],['learning','Potensi belajar',15],['timing','Bisa mulai Januari',15],['access','Peluang lolos / cocok profil',10],['brand','Brand / eksposur industri',5]];
const UNK=[['lokasi','Area magang','Jakarta + Tangerang/BSD + remote'],['durasi','Komitmen durasi','3–6 bulan'],['nonfin','Mau role non-Finance yang analitis?','Ya, kalau analitis'],['fmva','Progres FMVA','belum diisi'],['uob','Status tawaran UOB','perlu konfirmasi'],['cv','Versi CV terakhir','CV v1']];
const K='magang-raynald-v1';

const blank=()=>({v:1,updatedAt:0,settings:{target:2,fu:7,start:'2026-12-07',weekends:true,unk:{}},apps:[]});
let state=blank(),hadLocal=false;
try{const l=JSON.parse(localStorage.getItem(K)||'null');if(l&&Array.isArray(l.apps)){state=norm(l);hadLocal=true}}catch(e){}
function norm(d){const b=blank();const s=Object.assign(b.settings,d.settings||{});s.unk=Object.assign({},(d.settings||{}).unk||{});return{v:1,updatedAt:d.updatedAt||0,settings:s,apps:(d.apps||[]).map(a=>Object.assign({r:{}},a))}}

function score(a){const r=a.r||{};let s=CATW[a.cat]||0;for(const[k,,w]of RATES)s+=((+r[k]||3)/5)*w;return Math.round(s)}
const countOn=d=>state.apps.filter(a=>a.applied===d&&a.status!=='incaran').length;
const counts=d=>!state.settings.weekends&&[0,6].includes(pd(d).getDay());
function streak(){const T=state.settings.target,t=today();let n=0,d=countOn(t)>=T?t:addD(t,-1);
  while(d>=state.settings.start){if(counts(d)){d=addD(d,-1);continue}if(countOn(d)>=T){n++;d=addD(d,-1)}else break}return n}
const got=()=>state.apps.some(a=>a.status==='diterima');

/* ---------- sync (Supabase) ---------- */
const TABLE='trackers';
let user=null,cloud=false,saving=false,again=false,tmr;
const setSync=t=>{$('#sync').textContent=t};
const saveLocal=()=>{try{localStorage.setItem(K,JSON.stringify(state))}catch(e){}};
function persist(){state.updatedAt=Date.now();saveLocal();
  clearTimeout(tmr);tmr=setTimeout(flush,700);setSync(cloud?'Menyimpan…':'Tersimpan di browser ini');render()}
async function flush(){if(!cloud||!user)return;if(saving){again=true;return}saving=true;
  try{const{error}=await supabase.from(TABLE).upsert({user_id:user.id,data:state,updated_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error)throw error;setSync('Tersimpan di akunmu ✓')}
  catch(e){console.error(e);setSync('Gagal simpan ke cloud — aman di browser ini')}
  saving=false;if(again){again=false;flush()}}
window.addEventListener('beforeunload',()=>{if(tmr&&cloud){clearTimeout(tmr);flush()}});
async function loadCloud(){setSync('Memuat data…');
  try{const{data,error}=await supabase.from(TABLE).select('data').eq('user_id',user.id).maybeSingle();if(error)throw error;
    cloud=true;
    if(data&&data.data&&Array.isArray(data.data.apps)){const d=data.data;
      if(!hadLocal||(d.updatedAt||0)>=(state.updatedAt||0)){state=norm(d);saveLocal();render()}else flush()}
    else if(hadLocal)flush();
    setSync('Tersimpan di akunmu ✓')}
  catch(e){console.error(e);cloud=false;setSync('Cloud tidak tersedia — tersimpan di browser ini')}}

/* ---------- login (magic link) ---------- */
function showApp(on){$('#app').hidden=!on;$('#login').hidden=on;$('#logout').hidden=!on}
async function onSession(session){const u=session?.user||null;
  if(u&&user&&u.id===user.id)return;user=u;
  if(!user){cloud=false;showApp(false);setSync('Belum masuk');return}
  showApp(true);route();render();await loadCloud()}
$('#loginF').addEventListener('submit',async e=>{e.preventDefault();const email=$('#loginE').value.trim();if(!email)return;
  const b=$('#loginB');b.disabled=true;$('#loginMsg').textContent='Mengirim…';
  const{error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});
  b.disabled=false;
  $('#loginMsg').textContent=error?'Gagal: '+error.message:'Cek inbox '+email+' lalu klik link masuknya. Boleh tutup tab ini.'});
$('#logout').onclick=async()=>{clearTimeout(tmr);await flush();await supabase.auth.signOut();
  try{localStorage.removeItem(K)}catch(e){}state=blank();hadLocal=false;user=null;cloud=false;showApp(false);setSync('Belum masuk')};

/* ---------- toast ---------- */
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,2600)}

/* ---------- hari ini ---------- */
function renderToday(){const S=state.settings,t=today(),n=countOn(t),T=S.target;
  $('#todayLbl').textContent=pd(t).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' · lamaran hari ini';
  $('#todayCount').innerHTML=`${n}<small> / ${T}</small>`;
  const v=$('#verdict');
  if(got())v.textContent='Alhamdulillah, ada yang Diterima. Misi selesai 🎉';
  else if(counts(t))v.textContent='Hari libur di aturanmu. Boleh tetap apply.';
  else if(n>=T)v.textContent='Target hari ini beres. Mantap, lanjut besok.';
  else v.innerHTML=`Kurang <span style="color:var(--acc2)">${T-n} lamaran</span> lagi hari ini.`;
  $('#sStreak').textContent=streak();
  const ap=state.apps.filter(a=>a.applied&&a.status!=='incaran');$('#sTotal').textContent=ap.length;
  const wk=addD(t,-6);$('#sWeek').textContent='7 hari terakhir: '+ap.filter(a=>a.applied>=wk).length;
  $('#sDays').textContent=Math.max(0,Math.round((pd('2027-01-01')-pd(t))/864e5));
  $('#ruleN').textContent=T;$('#ruleF').textContent=S.fu;
  // ticks
  const end=t>'2027-01-31'?addD(t,10):'2027-01-31';let d=S.start,h='',max=1;const days=[];
  while(d<=end){days.push(d);if(d<=t)max=Math.max(max,countOn(d));d=addD(d,1)}
  const cap=Math.max(T,max);
  for(const x of days){const c=countOn(x);let cl='tk',ht=100;
    if(x>t){cl+=' fut';ht=30}else{if(c>=T)cl+=' met';else if(c>0)cl+=' part';else if(x<t)cl+=' miss';ht=Math.max(18,Math.round(c/cap*100))}
    if(counts(x))cl+=' off';if(x===t){cl+=' now';ht=Math.max(ht,40)}
    h+=`<div class="${cl}" style="height:${ht}%" title="${fmt(x)}: ${c} lamaran"></div>`}
  $('#ticks').innerHTML=h;
  $('#axis').innerHTML=`<span>${fmt(S.start)}</span><span style="color:var(--acc2)">Hari ini · ${fmt(t)}</span><span>1 Jan: target mulai magang</span><span>${fmt(end)}</span>`;
  // next actions
  const acts=[];const t3=addD(t,3);
  for(const a of state.apps){
    if(ACTIVE.includes(a.status)&&a.followUp&&a.followUp<=t)acts.push([0,a,`Follow-up ${a.followUp<t?'telat sejak '+fmt(a.followUp):'hari ini'}`,'bad']);
    if(a.status==='incaran'&&a.deadline&&a.deadline>=t&&a.deadline<=t3)acts.push([1,a,`Deadline ${fmt(a.deadline)} — lamar sekarang`,'hot']);
    if(a.status==='interview'||a.status==='offer')acts.push([2,a,a.next||(a.status==='offer'?'Putuskan offer':'Siapkan interview'),'ok']);
    if(a.status==='incaran'&&a.deadline&&a.deadline<t)acts.push([5,a,'Deadline lewat — cek masih buka atau tandai Mundur','']);}
  const inc=state.apps.filter(a=>a.status==='incaran'&&!(a.deadline&&a.deadline<t)).sort((x,y)=>score(y)-score(x)).slice(0,3);
  for(const a of inc)if(!acts.some(z=>z[1]===a))acts.push([3,a,a.next||'Skor tertinggi di incaran — lamar ini','']);
  acts.sort((x,y)=>x[0]-y[0]);
  $('#next').innerHTML=acts.length?acts.slice(0,7).map(([,a,m,c])=>`<div class="act"><div class="t"><b>${esc(a.company)}</b> · ${esc(a.role)}<br><span class="small">${c?`<span class="tag ${c}">${esc(m)}</span>`:esc(m)}</span></div><button class="btn sm" data-open="${esc(a.id)}" type="button">Buka</button></div>`).join('')
    :`<p class="mute" style="margin:0">Belum ada aksi. Buka tab <a href="#lowongan">Lowongan</a>, pilih 2 yang cocok, lalu catat di sini.</p>`;
  const pc=ST.map(([k,l])=>[l,state.apps.filter(a=>a.status===k).length]);const pm=Math.max(1,...pc.map(x=>x[1]));
  $('#pipe').innerHTML=pc.map(([l,c])=>`<div style="display:grid;grid-template-columns:8.5em minmax(0,1fr) 2em;gap:8px;align-items:center;font-size:14px;margin:5px 0"><span>${l}</span><span style="height:10px;border-radius:5px;background:var(--bg)"><span style="display:block;height:100%;width:${c/pm*100}%;background:${c?'var(--ink)':'transparent'};border-radius:5px"></span></span><span class="num" style="text-align:right">${c}</span></div>`).join('')}

/* ---------- tracker ---------- */
function renderTable(){const q=$('#fQ').value.toLowerCase(),fs=$('#fS').value,fk=$('#fK').value,o=$('#fO').value,t=today();
  let L=state.apps.filter(a=>(!fs||a.status===fs)&&(!fk||a.cat===fk)&&(!q||[a.company,a.role,a.division,a.notes,a.next,a.location].join(' ').toLowerCase().includes(q)));
  const z=v=>v||'9999';
  L.sort(o==='fu'?(a,b)=>z(a.followUp).localeCompare(z(b.followUp)):o==='dl'?(a,b)=>z(a.deadline).localeCompare(z(b.deadline)):o==='new'?(a,b)=>(b.createdAt||0)-(a.createdAt||0):(a,b)=>score(b)-score(a));
  if(!state.apps.length){$('#tbl').innerHTML=`<div class="empty">Tracker masih kosong. Catat lamaran pertama di tab <a href="#hari-ini">Hari ini</a> atau tekan + Tambah.</div>`;return}
  $('#tbl').innerHTML=`<table class="stack"><thead><tr><th>Perusahaan</th><th>Posisi</th><th>Kategori</th><th>Status</th><th>Dilamar</th><th>Follow-up</th><th>Langkah berikut</th><th style="text-align:right">Skor</th></tr></thead><tbody>${L.map(a=>{const s=score(a);const late=ACTIVE.includes(a.status)&&a.followUp&&a.followUp<=t;
    return `<tr data-open="${esc(a.id)}" tabindex="0"><td><b>${esc(a.company)}</b>${a.division?`<br><span class="small mute">${esc(a.division)}</span>`:''}</td><td>${esc(a.role)}</td><td class="small">${esc(CATS[a.cat]||'')}</td><td><span class="tag ${a.status==='diterima'?'ok':a.status==='ditolak'?'bad':''}">${esc(STL[a.status]||a.status)}</span></td><td class="num">${esc(fmt(a.applied))}</td><td class="num">${a.followUp&&ACTIVE.includes(a.status)?`<span class="${late?'tag bad':''}">${esc(fmt(a.followUp))}</span>`:''}</td><td class="small">${esc(a.next||'')}</td><td class="r"><span class="sc ${s>=75?'hi':''}">${s}</span></td></tr>`}).join('')}</tbody></table>${L.length?'':'<div class="empty">Tidak ada yang cocok dengan filter.</div>'}`}

/* ---------- drawer ---------- */
const FIELDS=[['company','Perusahaan','text',1],['role','Posisi / job title','text',1],['division','Divisi / fungsi'],['cat','Kategori','cat'],['location','Lokasi'],['arrangement','Sistem kerja','sel:WFO,Hybrid,Remote,Belum tahu'],['url','Link lowongan (https)','url',0,1],['source','Sumber (LinkedIn, Kalibrr, referral…)'],['found','Tanggal ketemu','date'],['deadline','Deadline lamaran','date'],['start','Perkiraan mulai','date'],['duration','Durasi'],['applied','Tanggal melamar','date'],['followUp','Tanggal follow-up','date'],['contact','Kontak / recruiter'],['cvVersion','Versi CV dipakai'],['skills','Skill yang diminta','area'],['interviews','Jadwal & catatan interview','area'],['next','Langkah berikutnya','text',0,1],['notes','Catatan (cover letter, kesan, gaji…)','area']];
let cur=null;
function openD(id){const a=id?state.apps.find(x=>x.id===id):null;if(id&&!a)return;
  cur=a?JSON.parse(JSON.stringify(a)):{id:uid(),status:'incaran',cat:'direct',found:today(),r:{},createdAt:Date.now()};cur._new=!a;
  $('#dT').textContent=a?a.company:'Tambah lowongan';
  $('#dSt').innerHTML=ST.map(([k,l])=>`<button type="button" class="btn sm" data-st="${k}" aria-pressed="${cur.status===k}">${l}</button>`).join('');
  $('#dF').innerHTML=FIELDS.map(([k,l,ty='text',req,full])=>{const v=esc(cur[k]||'');const f=full||ty==='area'?' full':'';
    let inp=ty==='area'?`<textarea name="${k}">${v}</textarea>`:ty==='cat'?`<select name="${k}">${Object.entries(CATS).map(([c,n])=>`<option value="${c}" ${cur.cat===c?'selected':''}>${n}</option>`).join('')}</select>`:ty.startsWith('sel:')?`<select name="${k}"><option value=""></option>${ty.slice(4).split(',').map(o=>`<option ${cur[k]===o?'selected':''}>${o}</option>`).join('')}</select>`:`<input name="${k}" type="${ty}" value="${v}" ${req?'required':''}>`;
    return `<label class="${f.trim()}">${l}${inp}</label>`}).join('')+(safeUrl(cur.url)?`<a class="full" href="${esc(cur.url)}" target="_blank" rel="noopener">Buka lowongan ↗</a>`:'');
  $('#dR').innerHTML=RATES.map(([k,l])=>`<div class="rate"><span>${l}</span><select data-r="${k}">${[1,2,3,4,5].map(n=>`<option ${((cur.r||{})[k]||3)==n?'selected':''}>${n}</option>`).join('')}</select></div>`).join('');
  $('#dD').hidden=cur._new;upSc();$('#ov').hidden=false;setTimeout(()=>$('#dF [name=company]').focus(),30)}
function readD(){for(const el of $('#dF').elements)if(el.name)cur[el.name]=el.value.trim();cur.r=cur.r||{};for(const s of document.querySelectorAll('[data-r]'))cur.r[s.dataset.r]=+s.value}
function upSc(){readD();$('#dSc').textContent=score(cur)}
function setStatus(a,k){const was=a.status;a.status=k;if(['dilamar','tes','interview'].includes(k)&&!a.applied)a.applied=today();
  if(k==='dilamar'&&was!=='dilamar'&&!a.followUp)a.followUp=addD(a.applied||today(),state.settings.fu)}
function closeD(){$('#ov').hidden=true;cur=null}
$('#dX').onclick=closeD;$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeD()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ov').hidden)closeD()});
$('#dF').addEventListener('input',upSc);$('#dR').addEventListener('change',upSc);
$('#dSt').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;readD();setStatus(cur,b.dataset.st);openRefresh()});
function openRefresh(){const keep=cur;const ex=state.apps.find(x=>x.id===keep.id);const nw=keep._new;
  $('#dSt').querySelectorAll('[data-st]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.st===keep.status));
  for(const el of $('#dF').elements)if(el.name&&keep[el.name]!==undefined)el.value=keep[el.name];upSc();void ex;void nw}
$('#dS').onclick=()=>{readD();if(!cur.company||!cur.role){toast('Isi perusahaan & posisi dulu');return}
  if(cur.url&&!safeUrl(cur.url)){toast('Link harus diawali https://');return}
  const isNew=cur._new;delete cur._new;cur.updatedAt=Date.now();
  if(isNew)state.apps.push(cur);else state.apps[state.apps.findIndex(x=>x.id===cur.id)]=cur;
  closeD();persist();toast(isNew?'Ditambahkan ke tracker':'Tersimpan')};
let delArm=0;$('#dD').onclick=()=>{if(Date.now()-delArm>3000){delArm=Date.now();$('#dD').textContent='Yakin? Klik lagi';setTimeout(()=>$('#dD').textContent='Hapus',3000);return}
  state.apps=state.apps.filter(x=>x.id!==cur.id);closeD();persist();toast('Dihapus')};
document.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o)openD(o.dataset.open)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-open]'))openD(e.target.dataset.open)});
$('#addBtn').onclick=()=>openD(null);

/* ---------- quick add ---------- */
$('#qK').innerHTML=Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
$('#quick').addEventListener('submit',e=>{e.preventDefault();const u=$('#qU').value.trim();if(u&&!safeUrl(u)){toast('Link harus diawali https://');return}
  const a={id:uid(),company:$('#qC').value.trim(),role:$('#qR').value.trim(),cat:$('#qK').value,url:u,found:today(),status:'incaran',r:{},createdAt:Date.now()};
  try{a.source=u?new URL(u).hostname.replace(/^www\./,''):''}catch(e){}
  setStatus(a,'dilamar');state.apps.push(a);e.target.reset();persist();
  const n=countOn(today());toast(n>=state.settings.target?`Target hari ini tercapai (${n}) 🔥`:`Tercatat. ${state.settings.target-n} lagi hari ini.`)});

/* ---------- lowongan ---------- */
const JOBS=[
 {c:'Surya Artha Nusantara Finance (SANF)',r:'SANFantastic Internship Program Batch VI',k:'adjacent',u:'https://www.kalibrr.com/id-ID/c/surya-artha-nusantara-finance/jobs/276231/sanfantastic-internship-program-batch-vi-2',s:'buka',dl:'2026-12-09',m:'Jakarta Selatan · 4 bulan · onsite',n:'Syaratnya pas: S1 min. semester 7, IPK ≥ 3,00, belum lulus sebelum Jan 2027. Divisi diumumkan via IG @joinsanf. DEADLINE 9 DES — lamar hari ini.'},
 {c:'Trimegah Sekuritas Indonesia',r:'Equity Research Intern (3–6 bulan)',k:'direct',u:'https://www.kalibrr.com/c/trimegah-securities/jobs/211499/equity-research-intern-3-6-months',s:'cek',m:'Jakarta Selatan · 3–6 bulan · full-time',n:'Role prioritas #1 kamu. Untuk mahasiswa tingkat akhir-1, butuh Excel. Halaman tidak menunjukkan tanggal — cek statusnya; kalau tutup, DM tim research/HR-nya di LinkedIn.'},
 {c:'Mekari',r:'Treasury Intern (Next Level Internship)',k:'direct',u:'https://mekari.hire.trakstar.com/jobs/fk0p5f4',s:'cek',m:'Jakarta · partially remote · 6 bulan',n:'Tombol Apply masih ada, tanpa deadline. Mahasiswa aktif boleh. Pekerjaannya monitoring cash flow & administrasi bank — treasury tapi cukup operasional.'},
 {c:'Amartha',r:'Corporate Finance Intern',k:'direct',u:'https://apply.workable.com/amartha/jobs/view/D022898412.md',s:'cek',m:'Jakarta Selatan · min. 6 bulan · WFO',n:'Isinya bagus (model keuangan, variance analysis, valuasi). Diposting Apr 2026 dan salah satu situs mirror bilang sudah dihapus — cek dulu sebelum effort.'},
 {c:'Amartha',r:'Credit Risk Intern',k:'direct',u:'https://apply.workable.com/amartha/jobs/view/4AECBDA6BE.md',s:'cek',m:'Jakarta Selatan · WFO',n:'Analisis portofolio pinjaman digital. Status belum pasti — cek halaman.'},
 {c:'Indico (Telkomsel Ekosistem Digital)',r:'Financial Planning & Analysis Intern',k:'direct',u:'https://apply.workable.com/indico/jobs/view/82672AE347.md',s:'cek',m:'Jakarta Selatan · onsite',n:'FP&A: laporan bulanan, budgeting, forecasting, presentasi manajemen. Diposting Jul 2026 — cek masih buka.'},
 {c:'FLIN Indonesia',r:'Credit Analyst Trainee (Internship)',k:'direct',u:'https://www.kalibrr.com/id-ID/c/pt-flin-consultancy-indonesia/jobs/269463/credit-analyst-trainee',s:'cek',m:'Mega Kuningan, Jakarta Selatan',n:'Credit assessment dasar + monitoring portofolio. Status belum terverifikasi.'},
 {c:'Danareksa',r:'Investment Risk Intern',k:'direct',u:'https://kalibrr.id/c/danareksa/jobs/251548/investment-risk-intern',s:'cek',m:'Jakarta Pusat',n:'Review laporan keuangan debitur untuk monitoring investasi. Status belum terverifikasi; Danareksa sering buka intern — pantau halaman perusahaannya.'},
 {c:'Syailendra Capital',r:'Investment Intern',k:'direct',u:'https://app.semesteria.com/jobs/c8a87efd-add5-4e96-b045-7d046efb6a34',s:'cek',m:'Jakarta · onsite',n:'Postingan sudah agak lama (±9 bulan). Lebih baik pakai sebagai target: cari kontak HR/analis Syailendra di LinkedIn.'},
 {c:'The Langham Jakarta',r:'Finance & Purchasing Intern (Jan–Jun 2027)',k:'backup',u:'https://kitalulus.com/lowongan/detail/finance-purchasing-mumj',s:'buka',m:'Jakarta Selatan · Jan–Jun 2027',n:'Jadwalnya pas Januari, tapi kemungkinan besar administratif (hotel finance). Cadangan saja.'},
 {c:'Bank Indonesia',r:'Program Magang (pelajar & mahasiswa)',k:'adjacent',u:'https://www.bi.go.id/id/karier/internship-program.aspx',s:'program',m:'Jakarta · siklus per kuartal',n:'Bukan lowongan spesifik. BI buka magang bergelombang; pantau juga IG @bank_indonesia_jakarta untuk batch berikutnya.'},
 {c:'UOB Indonesia',r:'Eksplor divisi Finance (bukan Marketing)',k:'direct',u:'https://www.linkedin.com/jobs/search/?keywords=UOB%20intern&location=Indonesia',s:'program',m:'Jalur internal',n:'Bukan lowongan publik — pakai template "UOB" di tab Template untuk tanya kemungkinan Corporate Banking / Treasury / Risk / FP&A.'}];
const SL={buka:['tag ok','Terlihat buka (7 Des)'],cek:['tag','Status perlu dicek'],program:['tag','Program / jalur']};
const BOARDS=[['LinkedIn · finance intern','https://www.linkedin.com/jobs/search/?keywords=finance%20intern&location=Jakarta%2C%20Indonesia&f_TPR=r604800'],['LinkedIn · equity research intern','https://www.linkedin.com/jobs/search/?keywords=equity%20research%20intern&location=Indonesia'],['LinkedIn · analyst intern','https://www.linkedin.com/jobs/search/?keywords=analyst%20intern&location=Jakarta%2C%20Indonesia&f_TPR=r604800'],['JobStreet · finance intern','https://id.jobstreet.com/finance-intern-jobs/in-Jakarta-Raya'],['Indeed · finance intern','https://id.indeed.com/jobs?q=finance+intern&l=Jakarta'],['Glints · finance intern','https://glints.com/id/opportunities/jobs/explore?keyword=finance%20intern&country=ID'],['Kalibrr','https://www.kalibrr.com/id-ID/job-board'],['Dealls','https://dealls.com/loker'],['Magenta BUMN','https://magenta.bumn.go.id'],['CFA Society Indonesia · career','https://www.cfasociety.org/indonesia/society-news-resources/career-center']];
const TARGETS=['Mandiri Sekuritas','BRI Danareksa Sekuritas','BNI Sekuritas','Trimegah Sekuritas','Mirae Asset Sekuritas','OCBC Sekuritas','Samuel Sekuritas','Ciptadana Sekuritas','Sucor Sekuritas','Indo Premier Sekuritas','Manulife Investment Management','Schroders Indonesia','Bank Mandiri','BCA','BRI','UOB Indonesia','OCBC Indonesia','Danareksa','Mandiri Capital Indonesia','Bibit','Pluang','Ajaib'];
const SITES=[['linkedin','LinkedIn','#0a66c2','Li'],['kalibrr','Kalibrr','#1f4fd1','K'],['workable','Workable','#00756a','W'],['trakstar','Mekari Careers','#4b4fd8','Mk'],['semesteria','Semesteria','#7b3fe4','S'],['kitalulus','KitaLulus','#1d8fd6','KL'],['bi.go.id','Bank Indonesia','#14407f','BI'],['jobstreet','JobStreet','#d6036f','JS'],['indeed','Indeed','#2557a7','In'],['glints','Glints','#e8572a','G'],['dealls','Dealls','#5a46d6','D'],['magenta','Magenta BUMN','#b0124f','MB'],['cfasociety','CFA Society Indonesia','#24345e','CFA']];
function site(u){let h='';try{h=new URL(u).hostname.replace(/^www\./,'')}catch(e){}const m=SITES.find(s=>h.includes(s[0]));return m?{n:m[1],c:m[2],m:m[3],h}:{n:h||'Situs',c:'#55575d',m:(h[0]||'?').toUpperCase(),h}}
const logo=s=>`<span class="logo" style="background:${s.c}" aria-hidden="true">${esc(s.m)}</span>`;
function renderJobs(){const have=new Set(state.apps.map(a=>a.url));
  $('#jobs').innerHTML=JOBS.map((j,i)=>{const[cl,lb]=SL[j.s];const urg=j.dl&&j.dl>=today();const st=site(j.u);return `<article class="job"><div class="via">${logo(st)}<div><b>${esc(st.n)}</b><br><span>${esc(st.h)}</span></div></div><div class="row"><span class="${cl}">${lb}</span>${urg?`<span class="tag hot">Deadline ${fmt(j.dl)}</span>`:''}<span class="tag">${CATS[j.k]}</span></div><h4>${esc(j.r)}</h4><div><b>${esc(j.c)}</b> · <span class="small mute">${esc(j.m)}</span></div><p class="small" style="margin:4px 0">${esc(j.n)}</p><div class="row"><a class="btn sm" style="display:inline-flex;align-items:center;text-decoration:none;color:var(--ink)" href="${esc(j.u)}" target="_blank" rel="noopener">Buka ↗</a>${have.has(j.u)?'<span class="tag ok">Sudah di tracker</span>':`<button class="btn sm pri" data-job="${i}" type="button">+ Ke tracker</button>`}</div></article>`}).join('');
  $('#boards').innerHTML=BOARDS.map(([n,u])=>`<a href="${u}" target="_blank" rel="noopener">${logo(site(u))}${esc(n)} ↗</a>`).join('');
  const li=logo(site('https://www.linkedin.com'));
  $('#targets').innerHTML=TARGETS.map(n=>`<a href="https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(n+' intern')}&location=Indonesia" target="_blank" rel="noopener">${li}${esc(n)}</a>`).join('')}
$('#jobs').addEventListener('click',e=>{const b=e.target.closest('[data-job]');if(!b)return;const j=JOBS[+b.dataset.job];
  state.apps.push({id:uid(),company:j.c,role:j.r,cat:j.k,url:j.u,source:'Kurasi 7 Des 2026',location:j.m,deadline:j.dl||'',found:today(),status:'incaran',next:j.s==='buka'?'Lamar':'Cek masih buka, lalu lamar',notes:j.n,r:{},createdAt:Date.now()});persist();toast('Masuk tracker sebagai Incaran')});

/* ---------- templates ---------- */
const TPL=[
['Connect LinkedIn ke recruiter (≤300 karakter)',`Halo Kak [Nama], saya Raynald, mahasiswa Manajemen konsentrasi Keuangan FEB UI (semester 7). Saya tertarik dengan posisi [Posisi] di [Perusahaan] dan bisa mulai Januari 2027. Boleh saya kirim CV atau bertanya sedikit soal prosesnya? Terima kasih, Kak!`],
['Email lamaran singkat',`Subjek: Lamaran [Posisi] – Muchamad Raynald Ghazali (FEB UI)

Yth. Tim Rekrutmen [Perusahaan],

Saya Muchamad Raynald Ghazali, mahasiswa S1 Manajemen konsentrasi Keuangan, FEB Universitas Indonesia (angkatan 2023, semester 7). Saya ingin melamar posisi [Posisi] dan dapat mulai Januari 2027 selama [durasi].

Minat saya ada di analisis keuangan dan pasar modal. Di perkuliahan saya mengerjakan proyek CAPM (return saham, beta, alpha, risk-free rate) dan mempelajari analisis volatilitas dengan model ARCH/GARCH/EGARCH. Saat ini saya juga sedang menempuh program FMVA (Financial Modeling & Valuation Analyst). Di luar akademik, pengalaman saya di Abang None Jakarta dan kegiatan organisasi melatih komunikasi, presentasi, dan koordinasi dengan banyak pihak.

CV saya lampirkan. Terima kasih atas waktu dan pertimbangannya.

Hormat saya,
Muchamad Raynald Ghazali
[No. HP] · [Email] · [LinkedIn]`],
['Follow-up (±7 hari setelah melamar)',`Halo Kak [Nama] / Tim Rekrutmen [Perusahaan],

Saya Raynald, pada [tanggal] saya melamar posisi [Posisi]. Saya ingin menanyakan apakah ada perkembangan untuk proses seleksinya. Saya masih sangat tertarik dan siap mulai Januari 2027.

Terima kasih, Kak.
Raynald`],
['UOB — tanya peluang divisi Finance',`Halo [Pak/Bu/Kak Nama],

Terima kasih banyak atas kesempatan magang di divisi Marketing UOB Indonesia yang sempat dibicarakan dengan saya. Saya sangat menghargainya.

Boleh saya konfirmasi dulu status kesempatan tersebut (apakah masih terbuka, durasi, dan perkiraan tanggal mulai)? Selain itu, karena minat jangka panjang saya di bidang Finance, saya ingin bertanya apakah ada kemungkinan penempatan di fungsi seperti Corporate Banking, Treasury, Risk Management, Credit Analysis, Finance/FP&A, atau Wealth Management.

Kalau penempatan tersebut tidak memungkinkan, saya tetap terbuka untuk mendiskusikan kesempatan yang ada. Terima kasih atas waktunya.

Salam,
Raynald`],
['Pesan ke analis / tim equity research (informational)',`Halo Kak [Nama], saya Raynald dari FEB UI (Manajemen, konsentrasi Keuangan). Saya tertarik berkarier di equity research dan sedang mencari magang mulai Januari 2027. [Opsional, hanya kalau sudah jadi: Saya baru menyusun riset singkat tentang [BBRI/BMRI/BBCA] — DCF sederhana + P/E dan P/BV.] Kalau Kakak berkenan, boleh saya tanya 10 menit soal bagaimana tim research [Perusahaan] merekrut intern? Terima kasih!`],
['LinkedIn connect (English)',`Hi [Name], I'm Raynald, a Finance-concentration Management student at Universitas Indonesia. I'm looking for an analyst internship starting January 2027 and am very interested in [Company]'s [team]. Would you be open to a short chat or pointing me to the right person? Thank you!`]];
function renderTpl(){$('#tpls').innerHTML=TPL.map(([h,b],i)=>`<div class="tpl"><div class="hd"><b>${esc(h)}</b><button class="btn sm" data-cp="${i}" type="button">Salin</button></div><pre>${esc(b)}</pre></div>`).join('')}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Tersalin')}catch(e){toast('Gagal menyalin — blok teks lalu salin manual')}}
$('#tpls').addEventListener('click',e=>{const b=e.target.closest('[data-cp]');if(b)copy(TPL[+b.dataset.cp][1])});

/* ---------- settings ---------- */
function renderSet(){const S=state.settings;$('#stN').value=S.target;$('#stF').value=S.fu;$('#stD').value=S.start;$('#stW').value=S.weekends?'1':'0';
  $('#unk').innerHTML=UNK.map(([k,l,ph])=>`<label>${l}<input data-u="${k}" value="${esc(S.unk[k]||'')}" placeholder="${esc(ph)}"></label>`).join('')}
const setS=(k,v)=>{state.settings[k]=v;persist()};
$('#stN').onchange=e=>setS('target',Math.max(1,Math.min(20,+e.target.value||1)));
$('#stF').onchange=e=>setS('fu',Math.max(1,Math.min(30,+e.target.value||7)));
$('#stD').onchange=e=>{if(e.target.value)setS('start',e.target.value)};
$('#stW').onchange=e=>setS('weekends',e.target.value==='1');
$('#unk').addEventListener('change',e=>{const k=e.target.dataset.u;if(k){state.settings.unk[k]=e.target.value.trim();persist()}});
const COLS=['company','role','division','cat','status','location','arrangement','url','source','found','deadline','start','duration','applied','followUp','contact','cvVersion','skills','interviews','next','notes'];
function csv(){const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;return '﻿'+[COLS.concat('score').join(','),...state.apps.map(a=>COLS.map(c=>q(c==='cat'?CATS[a.cat]:c==='status'?STL[a.status]:a[c])).concat(score(a)).join(','))].join('\n')}
function save(name,data,type){try{const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Diunduh: '+name)}
  catch(e){copy(data);toast('Unduhan gagal — isi disalin ke clipboard')}}
$('#exC').onclick=()=>save(`tracker-magang-${today()}.csv`,csv(),'text/csv;charset=utf-8');
$('#exJ').onclick=()=>save(`tracker-magang-${today()}.json`,JSON.stringify(state,null,1),'application/json');
$('#cpJ').onclick=()=>copy(JSON.stringify(state));
let imArm=0;$('#imB').onclick=()=>{let d;try{d=JSON.parse($('#imT').value)}catch(e){$('#imMsg').textContent='JSON tidak valid.';return}
  if(!d||!Array.isArray(d.apps)){$('#imMsg').textContent='Format tidak dikenali (butuh "apps").';return}
  if(Date.now()-imArm>4000){imArm=Date.now();$('#imMsg').textContent=`Akan mengganti ${state.apps.length} data dengan ${d.apps.length}. Klik lagi untuk yakin.`;return}
  state=norm(d);persist();$('#imT').value='';$('#imMsg').textContent='Impor berhasil.'};

/* ---------- routing ---------- */
const VIEWS=['hari-ini','tracker','lowongan','template','setelan'];
function route(){const h=location.hash.slice(1);const v=VIEWS.includes(h)?h:'hari-ini';
  for(const x of VIEWS)$('#v-'+x).hidden=x!==v;
  document.querySelectorAll('#tabs a').forEach(a=>a.getAttribute('href')==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}
addEventListener('hashchange',route);
['#fQ','#fS','#fK','#fO'].forEach(s=>$(s).addEventListener('input',renderTable));
$('#fS').innerHTML+=ST.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
$('#fK').innerHTML+=Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');

function render(){renderToday();renderTable();renderJobs();if(document.activeElement?.closest?.('#v-setelan')==null)renderSet()}
renderTpl();route();render();
supabase.auth.getSession().then(({data})=>onSession(data.session));
supabase.auth.onAuthStateChange((_ev,session)=>{setTimeout(()=>onSession(session),0)});
let lastDay=today();setInterval(()=>{if(today()!==lastDay){lastDay=today();render()}},60000);
