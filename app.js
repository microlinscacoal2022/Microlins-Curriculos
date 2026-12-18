import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id);
const keys=['nome','endereco','cidade','estado','cep','telefone','email','idade','nascimento','nacionalidade','estadoCivil','cnh','vaga','situacao','formacao','periodo','instituicao','objetivo','experiencia','idiomas','cursos','habilidades','perfil','extras'];
const client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
// Estilos do quadro DISC aplicados aos modelos disponíveis.
const discCss=document.createElement('style');
discCss.textContent=`
.resume .disc-result-box{margin:12px 0 0;padding:0;background:transparent;border:0;border-radius:0;color:var(--ink,#223f60);break-inside:avoid}
.resume .disc-result-box h3{margin:0 0 5px;padding:0;border:0;font-size:12px;letter-spacing:.04em;color:var(--accent,#0e5792)}
.resume .disc-all-scores{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 0;margin:0 0 5px;font-size:11px;line-height:1.5}
.resume .disc-score-line{display:inline-flex;gap:4px;align-items:baseline;white-space:nowrap;padding:0;border:0;font-size:inherit;line-height:inherit}
.resume .disc-score-line:not(:last-child)::after{content:' | ';white-space:pre;margin:0 5px;color:inherit;opacity:.65}
.resume .disc-score-line strong{font-size:inherit;font-variant-numeric:tabular-nums;color:inherit}
.resume .disc-result-box p{margin:0;font-size:11px;line-height:1.5;color:inherit}
.resume .disc-result-box small{font-size:9px;line-height:1.35;display:block;margin-top:3px;opacity:.85}
@media print{.resume .disc-result-box{break-inside:avoid}}
`;
document.head.append(discCss);

let paymentResumeId=null, lastAdminCode="", exportAllowed=false, savedPreviewWasProtected=false;
let isAdmin=false, adminRows=[], adminOffset=0, adminHasMore=false, adminViewing=null;
let user=null, rows=[], editingId=null, viewingId=null, photoData='',selectedTemplate='preto-laranja',discResult=null,accountDisc=null,discSaving=false,accessCheckSequence=0;
const msg=(id,s)=>{$(id).textContent=s;};
const displayName=u=>{const name=u?.user_metadata?.full_name||u?.user_metadata?.name;return String(name||u?.email?.split('@')[0]||'Usuário').trim().slice(0,80);};
const updateUsername=()=>{$('sidebarUsername').textContent=displayName(user);};
const isValidDisc=r=>!!(r?.scores&&['D','I','S','C'].every(k=>Number.isFinite(r.scores[k])&&r.scores[k]>=0&&r.scores[k]<=100));
const accountDiscFrom=u=>isValidDisc(u?.user_metadata?.disc_result)?u.user_metadata.disc_result:null;
const values=()=>({...Object.fromEntries(keys.map(k=>[k,$(k).value.trim()])),foto:photoData,modelo:selectedTemplate,disc:accountDisc});
// Rascunho local: preserva campos, foto, modelo e página ao trocar de aba ou retornar.
const draftKey=()=>user?.id?`microlins-curriculos-draft-v1:${user.id}`:null;
let restoringDraft=false, draftReady=false;
function persistDraft(){
 const key=draftKey();if(!key||restoringDraft||!draftReady)return;
 try{
  const page=['criar','visualizar','salvos','admin','pagamento'].includes(location.hash.slice(1))?location.hash.slice(1):'criar';
  localStorage.setItem(key,JSON.stringify({version:1,fields:Object.fromEntries(keys.map(k=>[k,$(k)?.value??''])),foto:photoData,modelo:selectedTemplate,editingId,page,updatedAt:Date.now()}));
 }catch(error){console.warn('Não foi possível guardar o rascunho local:',error);}
}
function restoreDraft(){
 const key=draftKey();if(!key)return false;
 let draft;try{draft=JSON.parse(localStorage.getItem(key)||'null');}catch{return false;}
 if(!draft||draft.version!==1||!draft.fields)return false;
 restoringDraft=true;
 try{
  for(const k of keys)if($(k))$(k).value=draft.fields[k]??'';
  photoData=typeof draft.foto==='string'?draft.foto:'';
  selectedTemplate=['preto-laranja','modelo2-simples-preto','modelo3-minimal','modelo4-moderno-pb'].includes(draft.modelo)?draft.modelo:'preto-laranja';
  editingId=draft.editingId||null;$('foto').value='';
  $('photoStatus').textContent=photoData?'Foto do currículo recuperada':'Nenhuma foto selecionada';
  $('removePhoto').hidden=!photoData;$('editBanner').hidden=!editingId;
  buildGallery();const selected=templateNames.find(t=>t[0]===selectedTemplate);
  if($('modelSelectionStatus'))$('modelSelectionStatus').textContent='Modelo selecionado: '+(selected?.[1]||'Modelo 1')+'.';
  renderResume($('previewMount'),values());
  if(draft.page==='visualizar'&&$('nome').value.trim())renderChosen();
  return true;
 }finally{restoringDraft=false;}
}
function clearDraft(){const key=draftKey();if(key){try{localStorage.removeItem(key);}catch{}}}

function syncAccountDisc(){accountDisc=accountDiscFrom(user);discResult=accountDisc;updateDiscStatus();updateDiscPage();}
function updateDiscPage(){
 const complete=isValidDisc(accountDisc);
 const panel=$('discCompleted');const frame=$('discFrame');
 if(panel)panel.hidden=!complete;
 if(frame)frame.hidden=complete;
 if(complete){
  const names={D:'Dominância',I:'Influência',S:'Estabilidade',C:'Conformidade'};
  const score=accountDisc.scores, highest=Math.max(...Object.values(score));
  const tops=Object.keys(names).filter(k=>score[k]===highest).map(k=>names[k]);
  $('discCompletedSummary').textContent='Perfil predominante: '+tops.join(' e ')+'.';
  $('discCompletedScores').textContent=Object.entries(names).map(([k,n])=>`${n}: ${Math.round(score[k])}%`).join(' • ');
  const stamp=accountDisc.completedAt?new Date(accountDisc.completedAt):null;
  $('discCompletedDate').textContent=stamp&&!Number.isNaN(stamp.getTime())?'Realizado em '+stamp.toLocaleDateString('pt-BR')+'. Resultado salvo nesta conta.':'Resultado salvo nesta conta.';
 }
 const btn=$('goDisc');if(btn){btn.hidden=complete;btn.disabled=complete;}
}

function fallbackObjective(d){return d.situacao==='experiencia'?`Busco uma oportunidade${d.vaga?' na área de '+d.vaga:''} para aplicar meus conhecimentos, aprender e contribuir com a equipe.`:`Busco minha primeira oportunidade${d.vaga?' na área de '+d.vaga:''} para desenvolver minhas habilidades, aprender e contribuir com dedicação e responsabilidade.`;}
function cleanData(raw={}) {
  const data={...raw};
  const allowed=['preto-laranja','modelo2-simples-preto','modelo3-minimal','modelo4-moderno-pb'];
  // Registros antigos do modelo vermelho removido são preservados no Modelo 1.
  if(data.modelo==='modelo2-vermelho') data.modelo='preto-laranja';
  if(!allowed.includes(data.modelo)) data.modelo='preto-laranja';
  return data;
}
function renderResume(container,raw){
  const d=cleanData(raw);
  container.replaceChildren($('resumeTemplate').content.cloneNode(true));
  const root=container.querySelector('.resume');
  root.dataset.template=d.modelo||selectedTemplate;
  // Prévia protegida por padrão; somente autorização confirmada remove a marca.
  root.classList.toggle('protected-resume',container.id!=='adminMount'||!isAdmin);
  const mark=document.createElement('div');mark.className='preview-watermark';mark.setAttribute('aria-hidden','true');
  const watermarkOwner=displayName(user);
  const watermarkText=`MICROLINS • PRÉVIA • ${watermarkOwner} • DOWNLOAD NÃO LIBERADO`;
  mark.setAttribute('aria-label','Prévia protegida do currículo');
  for(let i=0;i<30;i++){const span=document.createElement('span');span.textContent=watermarkText;mark.append(span);}root.append(mark);
  const field=k=>String(d[k]??'').trim();
  const set=(key,text)=>{
    const node=root.querySelector(`[data-r="${key}"]`);
    if(node) node.textContent=text??'';
  };
  const setSection=(key,text)=>{
    set(key,text);
    const el=root.querySelector(`[data-section="${key}"]`);
    if(el){const empty=!String(text||'').trim();el.hidden=empty;el.style.display=empty?'none':'';}
  };
  set('nome',field('nome').toLocaleUpperCase('pt-BR'));
  const role=root.querySelector('.role-pill');
  set('vaga',field('vaga').toLocaleUpperCase('pt-BR'));
  role.hidden=!field('vaga');
  const topo=[
    field('cidade'),
    field('idade')&&`${field('idade')} anos`,
    field('situacao')==='experiencia'?'Com experiência':field('situacao')==='primeiro'?'Primeiro emprego':''
  ].filter(Boolean).join(' • ');
  set('subtitulo',topo);
  root.querySelector('.resume-topline').hidden=!topo;
  const localidade=[field('cidade'),field('estado'),field('cep')].filter(Boolean).join(' - ');
  set('localidade',localidade);
  const localNode=root.querySelector('[data-r="localidade"]');
  if(localNode){const item=localNode.closest('.contact-item');if(item){const empty=!localidade;item.hidden=empty;item.style.display=empty?'none':'';}}
  for(const key of ['endereco','telefone','email']){
    set(key,field(key));
    const node=root.querySelector(`[data-r="${key}"]`);
    if(node){const item=node.closest('.contact-item');if(item){const empty=!field(key);item.hidden=empty;item.style.display=empty?'none':'';}}
  }
  setSection('idade',field('idade')?`${field('idade')} anos`:'');
  const birth=field('nascimento')?new Date(field('nascimento')+'T00:00:00').toLocaleDateString('pt-BR'):'';
  setSection('nascimento',birth);
  const formation=[
    field('formacao'),
    field('periodo')&&`Período: ${field('periodo')}`,
    field('instituicao')&&`Instituição: ${field('instituicao')}`
  ].filter(Boolean).join('\n');
  setSection('formacao',formation);
  setSection('objetivo',field('objetivo'));
  setSection('experiencia',field('experiencia'));
  setSection('cursos',field('cursos'));
  setSection('habilidades',field('habilidades'));
  setSection('perfil',field('perfil'));
  setSection('extras',field('extras'));
  setSection('idiomas',field('idiomas'));
  const contacts=root.querySelector('.contact-list');
  const contactSection=contacts?.closest('.mod-block');
  if(contactSection){const empty=!Array.from(contacts.querySelectorAll('.contact-item')).some(el=>!el.hidden);contactSection.hidden=empty;contactSection.style.display=empty?'none':'';}
  const img=root.querySelector('img.resume-photo');
  const photoSlot=root.querySelector('.photo-slot');
  const photoValid=typeof d.foto==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(d.foto);
  photoSlot.hidden=!photoValid;
  if(photoValid){
    img.src=d.foto;
    img.hidden=false;
  }else{
    img.removeAttribute('src');
    img.hidden=true;
  }
  const placeholder=root.querySelector('.photo-placeholder');
  if(placeholder)placeholder.hidden=true;
  if(d.disc && d.disc.scores && ['D','I','S','C'].every(k=>Number.isFinite(d.disc.scores[k])&&d.disc.scores[k]>=0&&d.disc.scores[k]<=100)){
    const labels={D:'Dominância',I:'Influência',S:'Estabilidade',C:'Conformidade'};
    const scores=d.disc.scores;
    const top=Math.max(...Object.values(scores));
    const winners=Object.keys(labels).filter(k=>scores[k]===top);
    const brief={
      D:'Identifica-se com iniciativa, tomada de decisões e desafios.',
      I:'Identifica-se com comunicação, entusiasmo e interação.',
      S:'Identifica-se com paciência, escuta e colaboração.',
      C:'Identifica-se com organização, atenção aos detalhes e planejamento.'
    };
    const section=document.createElement('section');section.className='disc-result-box';
    const title=document.createElement('h3');title.textContent='PERFIL COMPORTAMENTAL — DISC';section.append(title);
    const results=document.createElement('div');results.className='disc-all-scores';
    for(const key of ['D','I','S','C']){
      const line=document.createElement('div');line.className='disc-score-line';
      const name=document.createElement('span');name.textContent=`${labels[key]}`;
      const percent=document.createElement('strong');percent.textContent=`${Math.round(scores[key])}%`;
      line.append(name,percent);results.append(line);
    }
    section.append(results);
    const summary=document.createElement('p');
    const emphasis=document.createElement('strong');emphasis.textContent=(winners.length===1?'Perfil predominante: ':'Perfis predominantes: ')+winners.map(k=>labels[k]).join(' e ');summary.append(emphasis,document.createTextNode(' — '+winners.map(k=>brief[k]).join(' ')));
    section.append(summary);
    const note=document.createElement('small');note.textContent='Autoavaliação educativa • Percentuais independentes por dimensão.';section.append(note);
    const body=root.querySelector('.resume-body');body.append(section);
  }
}
function resetEditor(){clearDraft();editingId=null;photoData='';selectedTemplate='preto-laranja';discResult=accountDisc;updateDiscStatus();buildGallery();if($('modelSelectionStatus'))$('modelSelectionStatus').textContent='Modelo selecionado: Modelo 1.';$('form').reset();$('foto').value='';$('removePhoto').hidden=true;$('photoStatus').textContent='Nenhuma foto selecionada';$('editBanner').hidden=true;renderResume($('previewMount'),values());msg('editorMessage','');}
function populate(data){const d=cleanData(data);selectedTemplate=d.modelo||'preto-laranja';discResult=accountDisc;updateDiscStatus();buildGallery();const chosen=templateNames.find(t=>t[0]===selectedTemplate);if($('modelSelectionStatus'))$('modelSelectionStatus').textContent='Modelo selecionado: '+(templateNames.find(t=>t[0]===selectedTemplate)?.[1]||'Modelo 1')+'.';for(const k of keys)$(k).value=d[k]??'';photoData=d.foto||'';$('photoStatus').textContent=photoData?'Foto do currículo carregada':'Nenhuma foto selecionada';$('removePhoto').hidden=!photoData;renderResume($('previewMount'),values());persistDraft();}
function hasDisc(){return isValidDisc(accountDisc);}
function requireDisc(messageId='editorMessage'){
 if(hasDisc())return true;
 msg(messageId,'Para continuar, conclua primeiro o teste DISC obrigatório (24 perguntas).');
 navigate('criar');
 $('discSection')?.scrollIntoView({behavior:'smooth',block:'start'});
 return false;
}
function navigate(page){
 if(user&&!restoringDraft)persistDraft();
 // Modelo e DISC agora fazem parte da página Criar currículo; visualizar é uma etapa interna.
 if(['inicio','disc','modelos'].includes(page))page='criar';
 if(page==='admin'&&!isAdmin)page='criar';
 const valid=['criar','visualizar','salvos','admin','pagamento'].includes(page)?page:'criar';
 $('pageInicio').hidden=true;$('pageCriar').hidden=valid!=='criar';$('pageDisc').hidden=true;$('pageModelos').hidden=true;$('pageVisualizar').hidden=valid!=='visualizar';$('pageSalvos').hidden=valid!=='salvos';$('pageAdmin').hidden=valid!=='admin';$('pagePagamento').hidden=valid!=='pagamento';
 if(valid==='admin'&&isAdmin&&!adminRows.length)loadAdmin(true);
 const navPage=valid==='visualizar'||valid==='pagamento'?'criar':valid;
 document.querySelectorAll('[data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===navPage);b.setAttribute('aria-current',b.dataset.page===navPage?'page':'false');});
 if(location.hash!=='#'+valid)history.replaceState(null,'','#'+valid);if(user&&!restoringDraft)persistDraft();window.scrollTo(0,0);
}
async function authScreen(){
 const logged=!!user;
 if(!logged){accessCheckSequence++;$('authScreen').hidden=false;$('workspace').hidden=true;isAdmin=false;adminRows=[];adminViewing=null;$('navAdmin').hidden=true;$('pageAdmin').hidden=true;$('authPassword').value='';accountDisc=null;discResult=null;resetEditor();updateDiscPage();rows=[];viewingId=null;$('savedViewer').hidden=true;return;}
 // Cadastro e acesso são abertos a qualquer pessoa com e-mail e senha.
 // A autorização de download é concedida por código de uso único.
 const seq=++accessCheckSequence, current=user;
 $('authScreen').hidden=true;$('workspace').hidden=false;
 checkAdmin();
 if(seq!==accessCheckSequence||user?.id!==current.id)return;
 msg('authstatus',`Conta ativa: ${current.email}.`);
 updateUsername();syncAccountDisc();buildGallery();
 const requested=location.hash.slice(1);
 const validPages=['criar','visualizar','salvos','admin','pagamento'];
 const page=validPages.includes(requested)?requested:'criar';
 if(page==='visualizar'&&$('nome').value.trim())renderChosen();
 navigate(page);
}
function selectedCard(row){const card=document.createElement('div');card.className='saved-card';const title=document.createElement('h3');title.textContent=row.nome||'Currículo';const date=document.createElement('small');date.textContent=`Salvo em ${new Date(row.updated_at||Date.now()).toLocaleDateString('pt-BR')}`;const btn=document.createElement('div');btn.className='actions';const open=document.createElement('button');open.textContent='Visualizar';open.onclick=()=>showSaved(row.id);const edit=document.createElement('button');edit.className='light';edit.textContent='Editar';edit.onclick=()=>editSaved(row.id);const del=document.createElement('button');del.className='danger';del.textContent='Excluir';del.onclick=()=>deleteSaved(row.id);btn.append(open,edit,del);card.append(title,date,btn);return card;}
function renderList(){const list=$('savedList');list.replaceChildren();if(!rows.length){const p=document.createElement('p');p.textContent='Você ainda não tem currículos salvos. Clique em Criar currículo para começar.';list.append(p);}else rows.forEach(r=>list.append(selectedCard(r)));}
async function refresh(){
 if(!user)return;
 const target=user.id;
 const {data,error}=await client.from('curriculos').select('id,nome,conteudo,updated_at').eq('usuario_id',target).order('updated_at',{ascending:false});
 if(target!==user?.id)return;
 if(error){msg('cloudmessage','Erro ao carregar currículos: '+error.message);return;}
 rows=data||[];renderList();
 // Recupera resultados de currículos antigos que já tinham DISC e os associa à conta uma vez.
 if(!accountDisc){
  const old=rows.find(row=>isValidDisc(row.conteudo?.disc))?.conteudo.disc;
  if(old){
   const {data:updated,error:updateError}=await client.auth.updateUser({data:{disc_result:old}});
   if(target!==user?.id)return;
   if(updateError){msg('cloudmessage','Currículos carregados, mas não foi possível associar o DISC antigo à conta: '+updateError.message);return;}
   user=updated.user||user;syncAccountDisc();renderResume($('previewMount'),values());
  }
 }
}
function showSaved(id){const row=rows.find(r=>r.id===id);if(!row)return;viewingId=id;renderResume($('savedMount'),row.conteudo||{});$('savedViewerTitle').textContent=row.nome||'Currículo salvo';$('savedViewer').hidden=false;navigate('salvos');$('savedViewer').scrollIntoView({behavior:'smooth',block:'start'});void checkPreviewAccess(id);}
function editSaved(id){const row=rows.find(r=>r.id===id);if(!row)return;resetEditor();editingId=id;populate(row.conteudo||{});$('editBanner').hidden=false;navigate('criar');}
async function deleteSaved(id){if(!confirm('Excluir este currículo da sua conta? Esta ação não pode ser desfeita.'))return;const {error}=await client.from('curriculos').delete().eq('id',id).eq('usuario_id',user.id);if(error)return msg('cloudmessage','Erro ao excluir: '+error.message);if(viewingId===id){viewingId=null;$('savedViewer').hidden=true;}if(editingId===id)resetEditor();await refresh();msg('cloudmessage','Currículo excluído.');}
async function submitAuth(method){
 const name=$('authName').value.trim(), email=$('authEmail').value.trim(), password=$('authPassword').value;
 if(!name||!email||!password)return msg('authmessage','Preencha os três campos: nome, e-mail e senha.');
 if(password.length<6)return msg('authmessage','A senha precisa ter pelo menos 6 caracteres.');
 const btn=$(method==='signUp'?'signup':'signin');
 btn.disabled=true;
 try{
  if(method==='signUp'){
   const {data,error}=await client.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:location.origin}});
   if(error)throw error;
   msg('authmessage',!data.session?'Cadastro solicitado. Confirme seu e-mail antes de entrar.':'Conta criada com sucesso.');
  }else{
   const {data,error}=await client.auth.signInWithPassword({email,password});
   if(error)throw error;
   const savedName=String(data.user?.user_metadata?.full_name||data.user?.user_metadata?.name||'').trim();
   const normalizeName=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
   if(savedName && normalizeName(savedName)!==normalizeName(name)){
    await client.auth.signOut();
    msg('authmessage','O nome informado não corresponde ao cadastro desta conta. Confira o nome cadastrado.');
    return;
   }
   // Contas antigas sem nome cadastrado são atualizadas no primeiro acesso válido.
   if(!savedName){
    const {error:updateError}=await client.auth.updateUser({data:{full_name:name}});
    if(updateError)throw updateError;
   }
   msg('authmessage','Acesso realizado.');
  }
 }catch(error){msg('authmessage',error.message||'Falha de autenticação.');}
 finally{btn.disabled=false;}
}
function updateDiscStatus(){
 const status=$('discStatus');if(!status)return;
 if(isValidDisc(accountDisc)){
  const names={D:'Dominância',I:'Influência',S:'Estabilidade',C:'Conformidade'};
  const top=Math.max(...Object.values(accountDisc.scores));
  const winners=Object.keys(names).filter(k=>accountDisc.scores[k]===top);
  status.textContent='✓ DISC concluído e salvo na sua conta. Perfil predominante: '+winners.map(k=>`${names[k]} (${accountDisc.scores[k]}%)`).join(' e ')+'. O resultado será usado automaticamente em todos os currículos.';
 }else status.textContent='Obrigatório: conclua as 24 perguntas do teste DISC para continuar a criação do currículo.';
}
window.addEventListener('message',async event=>{
 if(event.origin!==location.origin||event.source!==$('discFrame').contentWindow)return;
 if(event.data?.type!=='microlins:disc-result'||!user||discSaving||isValidDisc(accountDisc))return;
 const result=event.data.result;
 if(!isValidDisc(result))return;
 discSaving=true;
 const owner=user.id;
 const candidate={scores:{D:result.scores.D,I:result.scores.I,S:result.scores.S,C:result.scores.C},completedAt:result.completedAt||new Date().toISOString(),version:result.version||'educativo-1'};
 msg('discPageStatus','Salvando seu resultado na conta...');
 const {data,error}=await client.auth.updateUser({data:{disc_result:candidate}});
 discSaving=false;
 if(owner!==user?.id)return;
 if(error){msg('discPageStatus','Não foi possível salvar o DISC: '+error.message+'. Reabra a página e conclua o teste novamente, se necessário.');return;}
 user=data.user||user;
 syncAccountDisc();
 renderResume($('previewMount'),values());
 msg('discPageStatus','Resultado salvo no Supabase. Você não precisará repetir o teste nesta conta.');
 navigate('criar');
});
$('editUsername').onclick=async()=>{if(!user)return;const name=prompt('Qual nome deve aparecer no menu?',displayName(user));if(name===null)return;const cleaned=name.trim().slice(0,80);if(!cleaned)return alert('Informe um nome válido.');const {data,error}=await client.auth.updateUser({data:{full_name:cleaned}});if(error)return alert('Não foi possível atualizar: '+error.message);user=data.user||user;updateUsername();};
$('signin').onclick=()=>submitAuth('signIn');$('signup').onclick=()=>submitAuth('signUp');
$('forgot').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return msg('authmessage','Informe seu e-mail para recuperar a senha.');const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin});msg('authmessage',error?error.message:'Se o e-mail estiver cadastrado, você receberá instruções.');};
$('logout').onclick=async()=>{await client.auth.signOut();user=null;authScreen();history.replaceState(null,'',location.pathname);};
$('navAdmin').onclick=()=>{if(isAdmin)navigate('admin')};$('adminRefresh').onclick=()=>loadAdmin(true);$('adminMore').onclick=()=>loadAdmin(false);$('adminSearch').oninput=renderAdminList;$('adminClose').onclick=()=>{$('adminViewer').hidden=true;adminViewing=null};$('adminPrint').onclick=()=>{if(adminViewing)printResume('adminMount')};
$('navCriar').onclick=()=>{buildGallery();navigate('criar');};$('navSalvos').onclick=()=>navigate('salvos');$('cancelEdit').onclick=()=>{resetEditor();navigate('criar');};$('newResume').onclick=()=>resetEditor();
for(const k of keys)$(k).addEventListener('input',()=>{renderResume($('previewMount'),values());persistDraft();});
$('foto').onchange=async()=>{const file=$('foto').files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type))return msg('editorMessage','Escolha uma foto JPG, PNG ou WEBP.');if(file.size>12*1024*1024)return msg('editorMessage','A foto deve ter até 12 MB.');const read=()=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});try{const src=await read();const im=new Image();im.src=src;await im.decode();const side=460,ratio=Math.min(1,side/Math.max(im.width,im.height));const canvas=document.createElement('canvas');canvas.width=Math.round(im.width*ratio);canvas.height=Math.round(im.height*ratio);canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);photoData=canvas.toDataURL('image/jpeg',.76);$('photoStatus').textContent='Foto adicionada';$('removePhoto').hidden=false;msg('editorMessage','Foto pronta para salvar.');renderResume($('previewMount'),values());persistDraft();}catch(e){msg('editorMessage','Não foi possível abrir a foto. Tente outra imagem.');}};
$('removePhoto').onclick=()=>{photoData='';$('foto').value='';$('removePhoto').hidden=true;$('photoStatus').textContent='Nenhuma foto selecionada';renderResume($('previewMount'),values());persistDraft();};
let resumeSaving=false;
async function saveCloudResume(openPayment=false){
 if(!user||resumeSaving)return;
 const d=values(), messageId=openPayment?'chosenMessage':'editorMessage';
 if(!requireDisc(messageId))return;
 if(!d.nome){msg(messageId,'Preencha o nome completo antes de salvar.');if(openPayment)navigate('criar');return;}
 const owner=user.id, payload={nome:d.nome,conteudo:d,usuario_id:owner};
 resumeSaving=true;
 const buttons=['saveCloud','saveChosen','printChosen'];buttons.forEach(id=>$(id).disabled=true);
 msg(messageId,'Salvando currículo...');
 try{
  const q=editingId?client.from('curriculos').update(payload).eq('id',editingId).eq('usuario_id',owner):client.from('curriculos').insert(payload);
  const {data,error}=await q.select('id,nome,conteudo,updated_at').single();
  if(error)throw error;if(user?.id!==owner)return;
  rows=[data,...rows.filter(r=>String(r.id)!==String(data.id))];renderList();
  resetEditor();showSaved(data.id);msg('chosenMessage','');msg('cloudmessage','Currículo salvo com sucesso!');
  if(openPayment)await gateExport(data.id);
  await refresh();
 }catch(error){msg(messageId,'Não foi possível salvar ou abrir a liberação: '+error.message);alert('Não foi possível concluir: '+error.message);}
 finally{resumeSaving=false;buttons.forEach(id=>$(id).disabled=false);}
}
$('saveCloud').onclick=()=>saveCloudResume(false); $('saveChosen').onclick=()=>saveCloudResume(false);
$('closeSaved').onclick=()=>{$('savedViewer').hidden=true;viewingId=null;};$('printSaved').onclick=()=>gateExport(viewingId);$('pdf').onclick=()=>{if(!requireDisc('editorMessage'))return;if(!$('nome').value.trim())return msg('editorMessage','Preencha o nome antes de gerar o PDF.');renderResume($('previewMount'),values());msg('editorMessage','Salve o currículo para solicitar a liberação do PDF por código.');};$('editSaved').onclick=()=>editSaved(viewingId);
let savedPrintBackup=null;
function printResume(id){
 if($(id).querySelector('.protected-resume'))return;

 // Currículos de alunos usam exatamente a mesma área e as mesmas regras
 // de impressão do painel administrativo, evitando diferenças de CSS.
 let printId=id;
 if(id==='savedMount'){
   savedPrintBackup=$('adminMount').innerHTML;
   $('adminMount').innerHTML=$('savedMount').innerHTML;
   printId='adminMount';
 }

 document.querySelectorAll('.page').forEach(p=>p.classList.remove('print-target'));
 const section=printId==='adminMount'?'pageAdmin':printId==='savedMount'?'pageSalvos':printId==='selectedMount'?'pageVisualizar':'pageCriar';
 $(section).classList.add('print-target');

 exportAllowed=true;
 document.body.classList.add('print-authorized');
 $('previewMount').hidden=printId!=='previewMount';
 $('savedMount').hidden=printId!=='savedMount';
 $('selectedMount').hidden=printId!=='selectedMount';
 $('adminMount').hidden=printId!=='adminMount';
 window.print();
}
window.addEventListener('afterprint',()=>{
 exportAllowed=false;
 document.body.classList.remove('print-authorized');
 $('previewMount').hidden=false;
 $('savedMount').hidden=false;
 $('selectedMount').hidden=false;
 $('adminMount').hidden=false;
 if(savedPrintBackup!==null){
   $('adminMount').innerHTML=savedPrintBackup;
   savedPrintBackup=null;
 }
 if(savedPreviewWasProtected){$('savedMount').querySelector('.resume')?.classList.add('protected-resume');savedPreviewWasProtected=false;}
 document.querySelectorAll('.page').forEach(p=>p.classList.remove('print-target'));
});
window.addEventListener('hashchange',()=>{if(user)navigate(location.hash.slice(1));});
window.addEventListener('pagehide',persistDraft);
window.addEventListener('beforeunload',persistDraft);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistDraft();});

const templateNames=[
 ['preto-laranja','Modelo 1','Preto, branco e cinza, com foto circular e seções organizadas'],
 ['modelo2-simples-preto','Modelo 2','Visual clean, foto circular e cabeçalho em preto e marrom'],
 ['modelo3-minimal','Modelo 3','Preto e branco minimalista, foto retangular e leitura objetiva'],
 ['modelo4-moderno-pb','Modelo 4','Preto e branco, foto no cabeçalho e seções separadas por linhas']
];
function buildGallery(){const gallery=$('modelGallery');if(!gallery)return;gallery.replaceChildren();for(const [id,title,desc] of templateNames){const card=document.createElement('button');card.type='button';card.className='model-choice'+(selectedTemplate===id?' is-selected':'');card.setAttribute('aria-pressed',String(selectedTemplate===id));card.innerHTML=`<div class="thumb" data-template="${id}"><aside><span class="thumb-name">SEU NOME</span><span class="thumb-mini">Primeiro emprego</span><span class="thumb-role">CARGO OU VAGA</span><span class="mock-photo"></span></aside><main><div class="stack"><div class="mini-block"><i></i><i></i><i></i></div><div class="mini-block"><i></i><i></i><i></i></div><div class="mini-block"><i></i><i></i><i></i></div><div class="mini-block"><i></i><i></i><i></i></div></div></main></div><strong>${title}</strong><small>${desc}</small>`;card.onclick=()=>{selectedTemplate=id;buildGallery();const status=$('modelSelectionStatus');if(status)status.textContent='Modelo selecionado: '+title+'.';renderResume($('previewMount'),values());persistDraft();};gallery.append(card);}}
function renderChosen(){const chosen=templateNames.find(t=>t[0]===selectedTemplate);$('chosenModelName').textContent=chosen?.[1]||'Modelo';renderResume($('selectedMount'),values());}
$('goModels').onclick=()=>{if(!requireDisc('editorMessage'))return;if(!$('nome').value.trim())return msg('editorMessage','Preencha seu nome antes de continuar.');renderChosen();navigate('visualizar');};
const returnToForm=$('returnToForm');if(returnToForm)returnToForm.onclick=()=>navigate('criar');
const changeModelButton=$('changeModel');if(changeModelButton)changeModelButton.onclick=()=>{buildGallery();navigate('criar');const picker=$('modelPicker');if(picker)picker.scrollIntoView({behavior:'smooth',block:'start'});};
$('backToForm').onclick=()=>navigate('criar');
$('printChosen').onclick=()=>saveCloudResume(true);

// A segurança efetiva é garantida pelas políticas RLS no Supabase.
// A interface nunca recebe ou usa a chave service_role.
async function checkAdmin(){
 const id=user?.id;if(!id)return;
 const {data,error}=await client.rpc('is_curriculos_admin');
 if(id!==user?.id)return;
 isAdmin=!error&&data===true;
 $('navAdmin').hidden=!isAdmin;
 if(error&&location.hash==='#admin')msg('authstatus','Administração não configurada no Supabase.');
 if(isAdmin){loadAdminPayments();}if(!isAdmin){adminRows=[];adminViewing=null;$('pageAdmin').hidden=true;}
}
async function loadAdmin(reset=true){
 if(!isAdmin||!user)return;
 if(reset){adminOffset=0;adminRows=[];adminViewing=null;$('adminViewer').hidden=true;}
 const owner=user.id;
 msg('adminMessage','Carregando currículos...');
 const {data,error}=await client.from('curriculos')
  .select('id,usuario_id,nome,conteudo,updated_at')
  .order('updated_at',{ascending:false})
  .range(adminOffset,adminOffset+49);
 if(owner!==user?.id||!isAdmin)return;
 if(error){msg('adminMessage','Falha ao carregar: '+error.message+'. Verifique a configuração SQL de administrador.');return;}
 adminRows.push(...(data||[]));adminOffset+=data?.length||0;
 adminHasMore=(data?.length||0)===50;
 $('adminMore').hidden=!adminHasMore;
 msg('adminMessage','');renderAdminList();
}
function renderAdminList(){
 const list=$('adminList');list.replaceChildren();
 const query=$('adminSearch').value.trim().toLocaleLowerCase('pt-BR');
 const visible=adminRows.filter(r=>[r.nome,r.conteudo?.email,r.conteudo?.cidade,r.conteudo?.vaga].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(query)));
 $('adminCount').textContent=`${visible.length} exibidos de ${adminRows.length} carregados${adminHasMore?' (há mais currículos)':''}.`;
 if(!visible.length){const p=document.createElement('p');p.textContent=query?'Nenhum currículo encontrado entre os registros carregados.':'Nenhum currículo encontrado.';list.append(p);}
 for(const r of visible){
  const card=document.createElement('div');card.className='saved-card';
  const name=document.createElement('h3');name.textContent=r.nome||'Currículo sem nome';
  const meta=document.createElement('small');meta.textContent=[r.conteudo?.email,r.conteudo?.cidade,new Date(r.updated_at||Date.now()).toLocaleDateString('pt-BR')].filter(Boolean).join(' • ');
  const actions=document.createElement('div');actions.className='actions';
  const open=document.createElement('button');open.type='button';open.textContent='Visualizar';open.onclick=()=>{adminViewing=r.id;renderResume($('adminMount'),r.conteudo||{});$('adminViewerTitle').textContent=r.nome||'Currículo';$('adminViewer').hidden=false;document.getElementById('adminViewer').scrollIntoView({behavior:'smooth'});};
  const del=document.createElement('button');del.type='button';del.className='danger';del.textContent='Excluir';del.onclick=()=>deleteAdminResume(r);
  actions.append(open,del);card.append(name,meta,actions);list.append(card);
 }
}
async function deleteAdminResume(r){
 if(!isAdmin||!confirm(`Excluir DEFINITIVAMENTE o currículo de ${r.nome||'nome não informado'}? Essa ação não poderá ser desfeita.`))return;
 const {error}=await client.from('curriculos').delete().eq('id',r.id);
 if(error){msg('adminMessage','Erro ao excluir: '+error.message);return;}
 if(adminViewing===r.id){$('adminViewer').hidden=true;adminViewing=null;}
 adminRows=adminRows.filter(x=>x.id!==r.id);renderAdminList();msg('adminMessage','Currículo excluído.');
}


// Liberação por código com crédito de uma única exportação em PDF.
const payMsg=s=>msg('paymentMessage',s);
const escapeText=v=>String(v??'');
async function gateExport(id){
 if(!user||!id)return alert('Primeiro salve e abra um currículo da sua conta.');
 const row=rows.find(r=>String(r.id)===String(id));
 if(!row)return alert('Currículo não encontrado.');
 if(isAdmin){
  const root=$('savedMount').querySelector('.resume');
  root?.classList.remove('protected-resume');
  printResume('savedMount');
  return;
 }
 // Para alunos, abrir primeiro a tela de código. Não consultar RPC antes
 // dessa etapa: se a função de verificação não estiver no banco, o formulário
 // ainda deve aparecer normalmente.
 paymentResumeId=String(id);
 $('paymentResumeName').textContent='Currículo: '+(row.nome||'Sem nome');
 $('redemptionCode').value='';
 payMsg('Informe o código de uso único para liberar a exportação em PDF.');
 navigate('pagamento');
}
$('redeemCode').onclick=async()=>{
 if(!paymentResumeId)return;
 const code=$('redemptionCode').value.trim();if(!code)return payMsg('Informe um código.');
 $('redeemCode').disabled=true;
 try{
  const id=paymentResumeId;
  const {error:redeemError}=await client.rpc('resgatar_codigo_pdf_unico',{p_codigo:code,p_curriculo:id});
  if(redeemError)throw redeemError;
  // Resgata o código e consome o crédito imediatamente antes da impressão.
  // Assim, cada código libera exatamente uma exportação.
  const {data:consumed,error:consumeError}=await client.rpc('consumir_credito_pdf_unico',{p_curriculo:id});
  if(consumeError)throw consumeError;
  if(consumed!==true)throw new Error('A autorização não está disponível ou já foi utilizada. Solicite um novo código.');
  const row=rows.find(r=>String(r.id)===String(id));
  if(!row)throw new Error('Currículo não encontrado. Atualize a lista e tente novamente.');
  viewingId=id;
  renderResume($('savedMount'),row.conteudo||{});
  $('savedViewerTitle').textContent=row.nome||'Currículo salvo';
  $('savedViewer').hidden=false;
  paymentResumeId=null;
  $('redemptionCode').value='';
  navigate('salvos');
  const root=$('savedMount').querySelector('.resume');
  savedPreviewWasProtected=!!root?.classList.contains('protected-resume');
  root?.classList.remove('protected-resume');
  printResume('savedMount');
  payMsg('Código utilizado. A impressão do PDF foi liberada uma única vez.');
 }catch(error){
  const detail=error.message||'verifique o código e tente novamente.';
  if(/Could not find the function|schema cache|function .* does not exist/i.test(detail)){
   payMsg('A função de liberação ainda não existe no Supabase. Execute o arquivo ATUALIZAR_SUPABASE.sql incluído no pacote e tente novamente.');
  }else payMsg('Não foi possível liberar o PDF: '+detail);
 }
 finally{$('redeemCode').disabled=false;}
};
$('paymentBack').onclick=()=>navigate('salvos');
$('adminGenerateCode').onclick=async()=>{
 if(!isAdmin)return;
 $('adminGenerateCode').disabled=true;
 const {data,error}=await client.rpc('criar_codigo_curriculo');
 $('adminGenerateCode').disabled=false;
 if(error)return msg('adminPaymentMessage','Erro ao gerar código: '+error.message);
 lastAdminCode=data;$('adminNewCode').textContent=data;
 $('adminCopyCode').hidden=false;msg('adminPaymentMessage','Código criado. Ele libera uma única exportação em PDF.');
 loadAdminPayments();
};
$('adminCopyCode').onclick=async()=>{if(lastAdminCode){try{await navigator.clipboard.writeText(lastAdminCode);msg('adminPaymentMessage','Código copiado.');}catch(e){msg('adminPaymentMessage','Selecione e copie o código exibido.');}}};
$('adminLoadPayments').onclick=()=>loadAdminPayments();
async function loadAdminPayments(){
 if(!isAdmin||!user)return;
 const owner=user.id;
 const {data:codes,error}=await client.from('curriculos_codigos').select('codigo,usado_em,criado_em').order('criado_em',{ascending:false}).limit(40);
 if(!isAdmin||owner!==user?.id)return;
 const list=$('adminCodeList');list.replaceChildren();
 if(error){list.textContent='Não foi possível carregar códigos: '+error.message;return;}
 if(!codes?.length){list.innerHTML='<div class="admin-empty-state"><strong>Nenhum código gerado</strong><span>Use “Gerar novo código” para criar o primeiro código de uso único.</span></div>';return;}
 for(const r of codes){const p=document.createElement('p');p.className='admin-pay-row';p.textContent=`${r.codigo} — ${r.usado_em?'UTILIZADO':'DISPONÍVEL'} — criado em ${new Date(r.criado_em).toLocaleString('pt-BR')}`;list.append(p);}
}

// Medidas de dissuasão locais: não impedem captura pelo sistema operacional.
const previewShield=()=>{document.body.classList.toggle('preview-obscured',document.hidden||!document.hasFocus());};
window.addEventListener('blur',previewShield);window.addEventListener('focus',previewShield);document.addEventListener('visibilitychange',previewShield);
for(const type of ['contextmenu','copy','cut','dragstart','selectstart'])document.addEventListener(type,e=>{if(e.target instanceof Element&&e.target.closest('.protected-resume'))e.preventDefault();});
let captureTimer;
window.addEventListener('keydown',e=>{
 const protectedVisible=[...document.querySelectorAll('.protected-resume')].some(node=>node.getClientRects().length>0);
 if(!protectedVisible)return;
 if(e.key==='PrintScreen'||(e.metaKey&&e.shiftKey&&['3','4','5'].includes(e.key))){
  document.body.classList.add('preview-capture-attempt');clearTimeout(captureTimer);captureTimer=setTimeout(()=>document.body.classList.remove('preview-capture-attempt'),1600);
 }
});
client.auth.onAuthStateChange((event,session)=>{
 if(event==='PASSWORD_RECOVERY'){setTimeout(async()=>{const pass=prompt('Digite uma nova senha com pelo menos 6 caracteres:');if(pass===null)return;if(pass.length<6)return alert('A senha precisa ter pelo menos 6 caracteres.');const {error}=await client.auth.updateUser({password:pass});alert(error?error.message:'Senha atualizada com sucesso.');},0);}
 const previous=user?.id;user=session?.user||null;const accountChanged=previous!==user?.id;
 if(accountChanged){draftReady=false;paymentResumeId=null;isAdmin=false;adminRows=[];$('navAdmin').hidden=true;}
 // Renovação de sessão/retorno à aba não limpa os campos nem força a tela Criar.
 if(accountChanged||event==='INITIAL_SESSION'){
  void authScreen().then(async()=>{if(user&&!$('workspace').hidden){buildGallery();restoreDraft();draftReady=true;await refresh();}});
 }else if(event==='SIGNED_OUT'){void authScreen();}
});
const {data:{user:verifiedUser}}=await client.auth.getUser();user=verifiedUser||null;await authScreen();if(user&&!$('workspace').hidden){buildGallery();restoreDraft();draftReady=true;await refresh();}else{draftReady=false;resetEditor();}

/* ===== Microlins Careerfy-style multi-step builder ===== */
function initMicrolinsWizard(){
 const page=document.getElementById('pageCriar');
 if(!page||page.dataset.wizardReady==='1')return;
 const form=document.getElementById('form');
 const picker=document.getElementById('modelPicker');
 const disc=document.getElementById('discSection');
 const columns=page.querySelector('.columns');
 if(!form||!picker||!disc||!columns)return;
 page.dataset.wizardReady='1';
 const editorPanel=columns.querySelector(':scope > .panel');
 const preview=document.getElementById('previewMount');
 const title=page.querySelector('.section-title');
 const editBanner=document.getElementById('editBanner');
 const actionBar=editorPanel.querySelector(':scope > .actions');
 const notice=editorPanel.querySelector(':scope > .notice');
 const message=document.getElementById('editorMessage');
 const stageDefs=[
  {name:'Objetivo profissional',short:'Objetivo',meta:'Etapa 1 de 7',desc:'Conte qual oportunidade você procura e o que deseja alcançar.',ids:['vaga','objetivo']},
  {name:'Informações básicas',short:'Dados pessoais',meta:'Etapa 2 de 7',desc:'Informe seus dados de contato e as informações essenciais para o currículo.',ids:['nome','endereco','cidade','estado','cep','telefone','email','idade','nascimento','nacionalidade','estadoCivil','cnh','foto']},
  {name:'Experiência',short:'Experiência',meta:'Etapa 3 de 7',desc:'Conte sobre sua trajetória profissional. Se for seu primeiro emprego, você pode informar isso.',ids:['situacao','experiencia']},
  {name:'Formação',short:'Educação',meta:'Etapa 4 de 7',desc:'Adicione sua escolaridade e os dados da instituição de ensino.',ids:['formacao','periodo','instituicao']},
  {name:'Habilidades',short:'Competências',meta:'Etapa 5 de 7',desc:'Destaque cursos, conhecimentos, idiomas e qualidades importantes.',ids:['idiomas','cursos','habilidades']},
  {name:'Informações adicionais',short:'Adicionais',meta:'Etapa 6 de 7',desc:'Inclua um resumo sobre você, projetos, voluntariado e outras atividades relevantes.',ids:['perfil','extras']},
  {name:'Escolha um modelo',short:'Modelo',meta:'Etapa 7 de 7',desc:'Selecione o visual que melhor representa seu perfil profissional.',ids:[]}
 ];
 const fields=new Map();
 form.querySelectorAll(':scope > .field').forEach(el=>{const control=el.querySelector('input[id],select[id],textarea[id]');if(control)fields.set(control.id,el);});
 const shell=document.createElement('div');shell.className='cf-builder';
 const rail=document.createElement('aside');rail.className='cf-step-rail';
 rail.innerHTML='<div class="cf-rail-heading">Criar currículo</div><div class="cf-step-list" role="navigation" aria-label="Etapas do currículo"></div>';
 const list=rail.querySelector('.cf-step-list');
 const main=document.createElement('section');main.className='cf-main-panel';
 const heading=document.createElement('div');heading.className='cf-main-heading';
 heading.innerHTML='<div class="cf-kicker">Construtor de currículo</div><h2>Vamos montar seu currículo</h2><p>Preencha cada etapa. Seus dados aparecem na prévia ao lado.</p>';
 main.append(heading);
 const discDetails=document.createElement('details');discDetails.className='cf-disc-details';
 const discSummary=document.createElement('summary');discSummary.textContent='Teste de perfil DISC obrigatório — abra para concluir ou consultar seu resultado';
 discDetails.append(discSummary,disc);main.append(discDetails);
 if(editBanner){editBanner.classList.add('cf-edit-banner');main.append(editBanner);}
 const stagePanels=[];
 const stage7=picker;picker.classList.add('cf-stage-panel');
 const formStages=[];
 stageDefs.slice(0,6).forEach((def,index)=>{
  const panel=document.createElement('section');panel.className='cf-stage-panel';panel.dataset.stage=String(index);
  const intro=document.createElement('p');intro.className='cf-stage-intro';intro.textContent=def.desc;
  const group=document.createElement('div');group.className='cf-stage-fields';
  def.ids.forEach(id=>{const field=fields.get(id);if(field){group.append(field);fields.delete(id);}});
  panel.append(intro,group);formStages.push(panel);stagePanels.push(panel);
 });
 // Keep all controls inside the original form so existing save/edit logic is unchanged.
 form.classList.remove('fields');form.replaceChildren(...formStages);
 stageDefs[6].ids=[];stage7.dataset.stage='6';stage7.classList.add('cf-stage-panel');
 const stage7Intro=document.createElement('p');stage7Intro.className='cf-stage-intro';stage7Intro.textContent=stageDefs[6].desc;
 stage7.prepend(stage7Intro);stagePanels.push(stage7);
 main.append(form,stage7);
 // Existing action buttons retain their original IDs and behavior.
 const controls=document.createElement('div');controls.className='cf-stage-controls';
 const left=document.createElement('div');left.className='cf-control-left';
 const right=document.createElement('div');right.className='cf-control-right';
 const prev=document.createElement('button');prev.type='button';prev.className='cf-prev';prev.textContent='← Voltar';
 const next=document.createElement('button');next.type='button';next.className='cf-next';next.textContent='Continuar →';
 left.append(prev);right.append(next);controls.append(left,right);
 main.append(controls);
 if(actionBar){actionBar.classList.add('cf-action-bar');main.append(actionBar);}
 if(message)main.append(message);
 if(notice)main.append(notice);
 const previewPanel=document.createElement('aside');previewPanel.className='cf-preview-panel';
 const previewHeading=document.createElement('div');previewHeading.className='cf-preview-heading';
 previewHeading.innerHTML='<strong>Pré-visualização</strong><span>Atualizada em tempo real</span>';
 const canvas=document.createElement('div');canvas.className='cf-preview-canvas';
 if(preview){preview.hidden=false;preview.removeAttribute('aria-hidden');preview.style.display='block';canvas.append(preview);}
 const note=document.createElement('div');note.className='cf-preview-note';note.textContent='A aparência final pode variar conforme o conteúdo preenchido.';
 previewPanel.append(previewHeading,canvas,note);
 columns.remove();if(title)title.remove();
 shell.append(rail,main,previewPanel);page.append(shell);
 let current=0;const completed=new Set();
 const links=[];
 stageDefs.forEach((def,index)=>{
  const b=document.createElement('button');b.type='button';b.className='cf-step-link';
  b.innerHTML=`<span class="cf-step-number">${index+1}</span><span class="cf-step-copy"><span class="cf-step-name">${def.short}</span><span class="cf-step-meta">${def.meta}</span></span><span class="cf-step-check" aria-hidden="true"></span>`;
  b.addEventListener('click',()=>showStage(index));list.append(b);links.push(b);
 });
 function showStage(index){
  current=Math.max(0,Math.min(6,index));
  stagePanels.forEach((p,i)=>p.classList.toggle('is-active',i===current));
  links.forEach((b,i)=>{b.classList.toggle('is-active',i===current);b.classList.toggle('is-done',completed.has(i));b.querySelector('.cf-step-check').textContent=completed.has(i)?'✓':'';b.setAttribute('aria-current',i===current?'step':'false');});
  heading.querySelector('h2').textContent=stageDefs[current].name;
  heading.querySelector('p').textContent=stageDefs[current].desc;
  prev.hidden=current===0;next.hidden=current===6;
  const finish=document.getElementById('goModels');if(finish){finish.textContent='Visualizar currículo →';finish.classList.add('cf-finish');}
  // Only show the final preview action at the template stage.
  if(finish)finish.hidden=current!==6;
  const save=document.getElementById('saveCloud');if(save)save.hidden=current===6;
  const fresh=document.getElementById('newResume');if(fresh)fresh.hidden=current===6;
  const discComplete=!!document.getElementById('discCompleted')&&!document.getElementById('discCompleted').hidden;
  discSummary.textContent=discComplete?'✓ Teste DISC concluído — resultado associado à sua conta':'Teste de perfil DISC obrigatório — abra para concluir antes de finalizar';
 }
 prev.addEventListener('click',()=>showStage(current-1));
 next.addEventListener('click',()=>{completed.add(current);showStage(current+1);});
 // Refresh the DISC summary when the embedded assessment reports completion.
 window.addEventListener('message',()=>setTimeout(()=>showStage(current),80));
 document.getElementById('navCriar')?.addEventListener('click',()=>showStage(0));
 document.getElementById('newResume')?.addEventListener('click',()=>showStage(0));
 document.getElementById('cancelEdit')?.addEventListener('click',()=>showStage(0));
 showStage(0);
}
initMicrolinsWizard();

