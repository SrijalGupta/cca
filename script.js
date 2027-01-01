let units = [
  {id:101,active:true},{id:102,active:true},{id:103,active:true},
  {id:104,active:true},{id:105,active:true}
];
let events = [{title:'Network initialized with 5 rescue units',time:'Just now',type:'info'}];
let relayCurrent = false;
const $ = id => document.getElementById(id);
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function addEvent(title,type='info'){events.unshift({title,time:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),type});}
function setNotice(text,type='success'){$('notice').textContent=text;$('notice').className='notice '+type;}
async function callCpp(action,id=0){
  const response=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,units})});
  const data=await response.json(); if(!response.ok) throw new Error(data.error||'Backend error');
  units=data.units; relayCurrent=data.relayCurrent; render(data); return data;
}
function render(data=null){
  const active=units.filter(u=>u.active), failed=units.filter(u=>!u.active);
  const broken=data?data.broken:units.slice(0,-1).filter((u,i)=>!u.active||!units[i+1].active).length;
  $('totalCount').textContent=units.length; $('activeCount').textContent=active.length;
  $('failedCount').textContent=failed.length; $('brokenCount').textContent=broken;
  $('unitCountLabel').textContent=`${units.length} units`;
  $('overallStatus').textContent=failed.length?'Network attention required':'All systems operational';
  $('networkCanvas').innerHTML=units.map((u,i)=>{
    const connector=i<units.length-1?`<div class="connector ${u.active&&units[i+1].active?'':'broken'}"></div>`:'';
    return `<div class="node-wrap"><div class="node ${u.active?'':'failed'}"><strong>${u.id}</strong><small>${u.active?'ACTIVE':'FAILED'}</small></div>${connector}</div>`;
  }).join('');
  if(!relayCurrent){$('routePath').innerHTML='<span class="route-chip">Path needs rebuilding</span>';}
  else {const route=data?data.relayPath:active.map(u=>u.id);$('routePath').innerHTML=route.length?route.map((id,i)=>`${i?'<span class="route-arrow">→</span>':''}<span class="route-chip">${id}</span>`).join(''):'<span class="route-chip">No active units</span>';}
  $('unitList').innerHTML=units.map(u=>`<div class="unit-row"><div class="unit-info"><div class="unit-symbol ${u.active?'':'failed'}">▣</div><div><strong>Rescue Unit ${u.id}</strong><small>${u.active?'Operational':'Failure detected'}</small></div></div><button class="action-btn ${u.active?'fail':'recover'}" data-id="${u.id}">${u.active?'Simulate failure':'Recover unit'}</button></div>`).join('');
  $('activityList').innerHTML=events.slice(0,7).map(e=>`<div class="activity-item"><div class="activity-icon">${e.type==='failure'?'!':e.type==='recovery'?'↻':'•'}</div><div><strong>${escapeHtml(e.title)}</strong><small>${e.time}</small></div></div>`).join('');
  document.querySelectorAll('.action-btn').forEach(btn=>btn.addEventListener('click',()=>toggleUnit(Number(btn.dataset.id))));
}
async function toggleUnit(id){
  const unit=units.find(u=>u.id===id); if(!unit)return;
  try{const result=await callCpp(unit.active?'fail':'recover',id);addEvent(result.message,unit.active?'failure':'recovery');setNotice(result.message,unit.active?'warning':'success');render(result);}
  catch(e){setNotice(e.message,'error');}
}
$('addForm').addEventListener('submit',async e=>{
  e.preventDefault();const id=Number($('unitId').value);
  if(!Number.isInteger(id)||id<=0){setNotice('Enter a positive numeric unit ID.','error');return;}
  try{const result=await callCpp('add',id);$('unitId').value='';addEvent(result.message);setNotice(result.message,result.message.includes('added successfully')?'success':'error');render(result);}
  catch(err){setNotice(err.message,'error');}
});
$('restoreBtn').addEventListener('click',async()=>{try{const result=await callCpp('restore');addEvent(result.message);setNotice(result.message,'success');render(result);}catch(e){setNotice(e.message,'error');}});
$('resetBtn').addEventListener('click',async()=>{units=[{id:101,active:true},{id:102,active:true},{id:103,active:true},{id:104,active:true},{id:105,active:true}];events=[{title:'Demo network reset',time:'Just now',type:'info'}];try{const result=await callCpp('init');setNotice('Demo reset. All five rescue units are active.','success');render(result);}catch(e){setNotice(e.message,'error');}});
(async()=>{try{const result=await callCpp('init');render(result);}catch(e){setNotice(e.message,'error');}})();
