(async()=>{
const $=id=>document.getElementById(id),say=s=>$('feedback').textContent=s
const {url,key}=window.uotpTable||{}
if(!url||!key){say('Community discussions are opening soon.');return}
try{
const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.49.4?bundle')
const db=createClient(url,key,{auth:{detectSessionInUrl:true}})
let user=null,mine=false,before=null,focus=Number(location.hash.match(/^#question-(\d+)$/)?.[1])||null,version=0,last='',busy=false
const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn){const b=el('button',text,'chip');b.type='button';b.onclick=fn;return b}
async function rpc(fn,args){const {data,error}=await db.rpc('uotp_'+fn,args);if(error)throw error;return data}
function go(id=null,own=false,cursor=null){
 focus=id;mine=own;before=cursor
 history.replaceState(null,'',id?'#question-'+id:'#table')
 $('table').scrollIntoView();load()
}
function renderPost(p,root){
 const card=el(root?'article':'div','',root?'thread':'reply')
 card.id='question-'+p.id
 card.append(el('strong',p.nickname+(p.op&&!root?' · Asked this question':'')),el('small',' · '+new Date(p.posted).toLocaleString()),el(root?'h3':'p',p.body,'body'))
 const row=el('div','','row')
 if(root){
 const link=el('a','Question link');link.href='#question-'+p.id
 link.onclick=e=>{e.preventDefault();go(p.id)}
 row.append(link)
 }
 if(user)row.append(button(p.own?'Hide my post':'Report',async()=>{
 if(!confirm(p.own?'Hide this post and any replies from public view?':'Flag this post for review?'))return
 try{await rpc('action',{post_id:p.id,operation:p.own?'hide':'report'});say(p.own?'Post hidden.':'Report recorded for review.');await load()}catch{say('Action failed. Please try again.')}
 }))
 card.append(row);return card
}
async function load(quiet=false){
 const seq=++version
 try{
 const data=await rpc('feed',{mine,before_id:before,focus_id:focus})
 if(seq!==version)return
 const signature=JSON.stringify([user?.id,mine,before,focus,data])
 if(signature===last)return
 if(quiet&&[...$('threads').querySelectorAll('textarea')].some(x=>x.value||x===document.activeElement))return
 last=signature
 $('who').textContent=data.nickname?'Posting as '+data.nickname:'Signed in'
 $('choose').hidden=!!data.nickname
 $('all').setAttribute('aria-pressed',String(!mine&&!focus&&!before))
 $('mine').setAttribute('aria-pressed',String(mine))
 const questions=data.posts.filter(x=>!x.parent)
 const area=$('threads')
 area.replaceChildren()
 if(!questions.length)area.append(el('p',focus?'This discussion is unavailable.':mine?'You have no questions on this page.':before?'You’ve reached the end.':'Be the first to start a discussion.'))
 for(const q of questions){
 const card=renderPost(q,true),replies=data.posts.filter(x=>x.parent===q.id)
 card.append(el('strong',replies.length+(replies.length===1?' reply':' replies')))
 replies.forEach(r=>card.append(renderPost(r,false)))
 if(user){
 const form=el('form',''),label=el('label','Reply to '+q.nickname),field=el('textarea','')
 field.required=true;field.minLength=5;field.maxLength=1600
 label.append(field);form.append(label,el('button','Post reply','btn'))
 form.onsubmit=e=>post(e,q.id);card.append(form)
 }else card.append(button('Sign in to reply',()=>{$('signin').querySelector('input').focus()}))
 area.append(card)
 }
 $('older').hidden=!!focus||questions.length<10
 $('older').onclick=()=>go(null,mine,questions.at(-1).id)
 if(focus&&!quiet)area.scrollIntoView()
 const newest=mine||before||focus?(await rpc('feed',{})).posts:data.posts
 if(seq!==version)return
 $('latest').replaceChildren()
 for(const q of newest.filter(x=>!x.parent).slice(0,3)){
 const count=newest.filter(x=>x.parent===q.id).length
 const a=el('a',q.nickname+' · '+q.body.slice(0,95)+(q.body.length>95?'…':'')+' ('+count+(count===1?' reply)':' replies)'))
 a.href='#question-'+q.id;a.onclick=e=>{e.preventDefault();go(q.id)};$('latest').append(a)
 }
 }catch{if(seq===version){last='';say('Discussion unavailable. Select Refresh to try again.')}}
}
async function post(e,id){
 e.preventDefault();if(busy)return
 const form=e.target,field=form.querySelector('textarea'),name=$('nickname').value.trim()
 const hint=el('p','');hint.setAttribute('role','status');form.append(hint)
 if(!$('choose').hidden&&name.length<2){$('nickname').focus();hint.textContent='Choose a display name first.';return}
 if(field.value.trim().length<5){hint.textContent='Please write at least five characters.';return}
 busy=true;form.querySelector('button').disabled=true
 try{
 const newID=await rpc('post',{message:field.value.trim(),display_name:name,thread_id:id})
 field.value='';say(id?'Reply published.':'Question published.');last='';go(id||newID)
 }catch(err){hint.textContent=err.code==='23505'?'That display name is taken. Choose another.':err.message==='Slow down'?'Please wait before posting again.':'Could not post. Check your sign-in, name and message. Omit links and contact details.'}
 finally{busy=false;form.querySelector('button').disabled=false}
}
$('signin').onsubmit=async e=>{
 e.preventDefault()
 const {error}=await db.auth.signInWithOtp({email:e.target.querySelector('input').value.trim(),options:{emailRedirectTo:location.origin+location.pathname}})
 say(error?'Unable to send a link. Please try again later.':'Check your email and open the sign-in link. Then select The Table.')
}
$('ask').onsubmit=e=>post(e,null)
$('logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error)say('Sign-out failed. Please retry.')}
$('all').onclick=()=>go();$('mine').onclick=()=>go(null,true)
$('refresh').onclick=()=>{say('');last='';load()}
function update(session){
 user=session?.user||null
 $('signin').hidden=!!user;$('member').hidden=$('mine').hidden=!user
 $('filters').hidden=false
 if(!user){mine=false;$('nickname').value='';$('ask').reset();$('signin').reset();$('threads').replaceChildren()}
 last='';load()
}
const {data}=await db.auth.getSession();update(data.session)
db.auth.onAuthStateChange((event,s)=>{if((s?.user?.id||null)!==(user?.id||null))setTimeout(()=>update(s),0)})
setInterval(()=>{if(!document.hidden&&!busy)load(true)},20000)
}catch{say('Unable to connect to The Table. Please reload the page.')}
})()
