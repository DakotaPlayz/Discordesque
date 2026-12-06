import {expect} from '@playwright/test';
export const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333',S='44444444-4444-4444-8444-444444444444',CH='55555555-5555-4555-8555-555555555555',DM='66666666-6666-4666-8666-666666666666';
const now=()=>new Date().toISOString();
const profile=(id,name)=>({id,display_name:name,bio:'',status_text:'',pronouns:'',accent_color:'#75DCC2'});
const names={[A]:'Automation Tester',[B]:'Automation Peer',[C]:'Unrelated Tester'};
const user=id=>({id,aud:'authenticated',role:'authenticated',email:id+'@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:now()});
const session=id=>({access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user:user(id)});
export function database(){
 const p=[profile(A,names[A]),profile(B,names[B]),profile(C,names[C])];
 const make=(field,id)=>[{id:1,[field]:id,author_id:A,body:'Original own message',created_at:'2026-01-01T00:00:00Z',profiles:p[0]},{id:2,[field]:id,author_id:B,body:'Original peer message',created_at:'2026-01-01T00:01:00Z',profiles:p[1]}];
 return {profiles:p,servers:[{id:S,name:'Test community',owner_id:A,invite_code:'TEST-INVITE',description:'Test community description',created_at:now()}],channels:[{id:CH,server_id:S,name:'general',created_at:now()}],server_members:[{server_id:S,user_id:A},{server_id:S,user_id:B}],messages:make('channel_id',CH),direct_conversations:[{id:DM,user_low:A,user_high:B,created_at:now()}],direct_messages:make('conversation_id',DM),mirlume_channel_pins:[],mirlume_dm_pins:[],mirlume_reactions:[],mirlume_synced_drafts:[],mirlume_user_preferences:[],mirlume_profile_links:[],mirlume_friends:[],mirlume_dm_preferences:[],channel_attachments:[],requests:[],seq:10,files:[],voice:[]};
}
const keys={mirlume_synced_drafts:['user_id','kind','conversation_id'],mirlume_user_preferences:['user_id'],mirlume_profile_links:['user_id','slot'],mirlume_dm_preferences:['user_id','conversation_id'],mirlume_server_preferences:['user_id','server_id'],mirlume_channel_pins:['message_id'],mirlume_dm_pins:['message_id'],mirlume_reactions:['kind','message_id','user_id','emoji']};
export async function fixture(page,db=database(),uid=A,signedIn=true){
 const sess=session(uid);
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  if(u.hostname==='127.0.0.1')return route.continue();
  if(!['mirlume-test.invalid','mirlume-files.invalid'].includes(u.hostname))return route.abort();
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD','access-control-allow-headers':'*','access-control-expose-headers':'location,upload-offset,upload-length,tus-resumable','content-type':'application/json'};
  const send=(json,status=200,extra={})=>route.fulfill({status,headers:{...headers,...extra},body:JSON.stringify(json)});
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  const body=()=>req.postDataJSON()||{};
  db.requests.push({uid,path,method,query:u.search,body:req.postData()});
  if(u.hostname==='mirlume-files.invalid'){
   if(path.includes('/conversations/'))return send({files:db.files});
   if(path==='/v1/files'&&method==='POST'){const f={...body(),id:'file-'+(++db.seq),uploader_id:uid,uploaded_bytes:0,state:'uploading',expires_at:now()};db.files.push(f);return send({file:f});}
   const f=db.files.find(f=>path.startsWith('/v1/files/'+f.id));
   if(f&&method==='PUT'){if(db.delayUpload)await new Promise(r=>setTimeout(r,1500));f.bytes=req.postDataBuffer();f.uploaded_bytes=f.bytes.length;f.state='ready';return send({uploaded_bytes:f.uploaded_bytes});}
   if(f&&path.endsWith('/status'))return send({uploaded_bytes:f.uploaded_bytes});
   if(f)return route.fulfill({status:200,headers:{...headers,'content-type':'application/octet-stream'},body:f.bytes||Buffer.from('abc')});
   return send({error:'Not found'},404);
  }
  if(path.endsWith('/token'))return send(sess);
  if(path.endsWith('/logout'))return route.fulfill({status:204,headers});
  if(path.endsWith('/user'))return send(user(uid));
  if(path.includes('/storage/v1/upload/resumable'))return route.fulfill({status:201,headers:{...headers,location:'https://mirlume-test.invalid/storage/v1/upload/resumable/fixture','upload-offset':req.headers()['upload-length']||'0','tus-resumable':'1.0.0'}});
  if(path.includes('/storage/v1/object/sign/'))return send({signedURL:'/object/sign/fixture?token=fake'});
  if(path.includes('/rest/v1/rpc/')){
   const name=path.split('/').pop(),v=body();
   if(name==='create_server'){const id=crypto.randomUUID();db.servers.push({id,name:v.p_name,owner_id:uid,invite_code:'NEW',created_at:now()});db.server_members.push({server_id:id,user_id:uid});db.channels.push({id:crypto.randomUUID(),server_id:id,name:'general',created_at:now()});return send(id);}
   if(name==='join_server'){const s=db.servers.find(s=>s.invite_code===v.p_code);if(!s)return send({message:'Bad invite'},400);if(!db.server_members.some(x=>x.server_id===s.id&&x.user_id===uid))db.server_members.push({server_id:s.id,user_id:uid});return send(s.id);}
   if(name==='create_channel'){const id=crypto.randomUUID();db.channels.push({id,server_id:v.p_server_id,name:v.p_name,created_at:now()});return send(id);}
   if(name==='start_direct_message')return send(DM);
   if(name==='mirlume_find_people')return send(db.profiles.filter(p=>p.id!==uid&&p.display_name.toLowerCase().includes(v.p_query.toLowerCase())));
   if(name==='mirlume_friend_action'){const pair=[uid,v.p_peer].sort(),row=db.mirlume_friends.find(r=>r.user_low===pair[0]&&r.user_high===pair[1]);if(v.p_action==='remove')db.mirlume_friends=db.mirlume_friends.filter(r=>r!==row);else if(row)row.status='accepted';else db.mirlume_friends.push({user_low:pair[0],user_high:pair[1],requested_by:uid,status:'pending',created_at:now()});return send('ok');}
   if(name==='community_voice_join'){db.voice.push({user_id:uid,display_name:names[uid],session_id:v.session_token});return send(true);}
   if(name==='community_voice_leave'){db.voice=db.voice.filter(m=>m.user_id!==uid);return send(true);}
   if(name==='community_voice_poll')return send({members:db.voice,signals:[]});
   return send(true);
  }
  if(!path.startsWith('/rest/v1/'))return send({});
  const table=path.split('/').pop(),arr=db[table]??(db[table]=[]);
  const single=(req.headers().accept||'').includes('vnd.pgrst.object');
  const member=sid=>db.server_members.some(x=>x.server_id===sid&&x.user_id===uid);
  const participant=id=>db.direct_conversations.some(x=>x.id===id&&[x.user_low,x.user_high].includes(uid));
  const visible=(t,r)=>t==='servers'?member(r.id):t==='channels'||t==='server_members'?member(r.server_id):t==='messages'?member(db.channels.find(c=>c.id===r.channel_id)?.server_id):t==='direct_conversations'?[r.user_low,r.user_high].includes(uid):t==='direct_messages'?participant(r.conversation_id):['mirlume_synced_drafts','mirlume_user_preferences','mirlume_dm_preferences','mirlume_server_preferences'].includes(t)?r.user_id===uid:t==='mirlume_profile_links'?r.user_id===uid||r.is_visible:t==='mirlume_friends'?[r.user_low,r.user_high].includes(uid):true;
  const pinSource=table==='mirlume_channel_pins'?'messages':table==='mirlume_dm_pins'?'direct_messages':null;
  const expand=r=>pinSource?{...r,message:db[pinSource].find(m=>String(m.id)===String(r.message_id))}:r;
  function matches(r){for(const [k,v] of u.searchParams){if(['select','order','limit','offset','on_conflict','or'].includes(k))continue;const actual=k.split('.').reduce((o,p)=>o?.[p],r);if(v.startsWith('eq.')&&String(actual)!==v.slice(3))return false;if(v.startsWith('in.(')&&!v.slice(4,-1).split(',').map(x=>x.replace(/^"|"$/g,'')).includes(String(actual)))return false;if(v.startsWith('ilike.')&&!String(actual||'').toLowerCase().includes(v.slice(6).replaceAll('%','').toLowerCase()))return false;}return true;}
  const allowed=r=>visible(table,r)&&(!pinSource||(expand(r).message&&visible(pinSource,expand(r).message)));
  const selected=()=>arr.filter(allowed).filter(r=>matches(expand(r)));
  if(method==='GET'||method==='HEAD'){
   let rows=selected().map(expand);if(table==='messages')rows=rows.map(r=>({...r,profiles:db.profiles.find(p=>p.id===r.author_id)}));
   const order=u.searchParams.get('order');if(order){const [key,dir]=order.split('.');rows.sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''))*(dir==='desc'?-1:1));}
   if(u.searchParams.has('limit'))rows=rows.slice(0,Number(u.searchParams.get('limit')));
   return send(single?(rows[0]??null):rows);
  }
  if(method==='POST'){
   const records=[body()].flat().map(v=>({...v,...(!keys[table]&&v.id==null?{id:++db.seq}:{}),...(!v.created_at?{created_at:now()}:{}),...(pinSource?{pinned_by:uid}:{})}));
   for(const v of records){const k=keys[table];const old=k&&arr.find(r=>k.every(x=>String(r[x])===String(v[x])));if(old)Object.assign(old,v);else arr.push(v);}
   return send(single?records[0]:records,201);
  }
  const rows=selected().filter(r=>!['messages','direct_messages'].includes(table)||r.author_id===uid);
  if(method==='PATCH'){for(const r of rows)Object.assign(r,body());return send(single?rows[0]??null:rows);}
  if(method==='DELETE'){for(const r of rows)arr.splice(arr.indexOf(r),1);return send(rows);}
  return send({});
 });
 await page.addInitScript(({sess,signedIn})=>{if(signedIn&&!sessionStorage.getItem('fixture-initialized')){localStorage.setItem('sb-mirlume-test-auth-token',JSON.stringify(sess));sessionStorage.setItem('fixture-initialized','1');}}, {sess,signedIn});
 return db;
}
export async function home(page,db=database(),uid=A){await fixture(page,db,uid);await page.goto('/');await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();return db;}
export async function channel(page){await page.getByRole('button',{name:'Test community',exact:true}).first().click();await page.locator('.phase-channel-row .channel-item').filter({hasText:'general'}).first().click();await expect(page.getByRole('textbox',{name:'Message',exact:true})).toBeVisible();}
export async function dm(page,peer='Automation Peer'){await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Messages',exact:true}).click();await page.locator('.dm-thread').filter({hasText:peer}).click();await expect(page.getByRole('textbox',{name:'Direct message',exact:true})).toBeVisible();}
export async function action(page,body,name){const row=page.locator('article.message').filter({has:page.locator('.message-body').getByText(body,{exact:true})});await expect(row).toHaveCount(1);const more=row.getByRole('button',{name:'Message actions'});if(await more.isVisible())await more.click();await row.getByRole('button',{name,exact:true}).click();}
export async function sendMessage(page,body,isDM=false){await page.getByRole('textbox',{name:isDM?'Direct message':'Message',exact:true}).fill(body);await page.getByRole('button',{name:isDM?'Send direct message':'Send message',exact:true}).click();await expect(page.locator('.message-body').getByText(body,{exact:true})).toBeVisible();}
export async function you(page){const nav=page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'You',exact:true});const profile=page.getByRole('button',{name:'Your profile',exact:true});if(await nav.isVisible())await nav.click();else await profile.click();await expect(page.getByRole('heading',{name:'You',exact:true})).toBeVisible();}
export async function swipe(page,dx,dy=0,cancel=false){await page.locator('.chat').evaluate((el,{dx,dy,cancel})=>{const box=el.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;const fire=(type,cx,cy)=>{const t=new Touch({identifier:5,target:el,clientX:cx,clientY:cy});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'||type==='touchcancel'?[]:[t],changedTouches:[t]}));};fire('touchstart',x,y);fire('touchmove',x+dx,y+dy);fire(cancel?'touchcancel':'touchend',x+dx,y+dy);},{dx,dy,cancel});}
