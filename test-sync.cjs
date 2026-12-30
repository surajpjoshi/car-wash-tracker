const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),{randomUUID}=require('crypto');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const script=html.match(/<script>([\s\S]*)<\/script>/)[1];
new vm.Script(script);
const template=JSON.parse(fs.readFileSync(__dirname+'/data.json','utf8'));
const clone=x=>JSON.parse(JSON.stringify(x));
const remote={file:null,sha:0,offline:false,public:true,failAfterWrite:false,conflicts:0,requests:[]};
function response(status,value){return {ok:status>=200&&status<300,status,json:async()=>clone(value)};}
async function fakeFetch(url,options){
 if(remote.offline)throw Error('offline');
 assert(url.startsWith('https://api.github.com/repos/'),url);
 assert(options.headers.Authorization.startsWith('Bearer github_pat_'));
 remote.requests.push({url,method:options.method});
 if(!url.includes('/contents/data.json'))return response(200,{private:!remote.public});
 if(options.method==='GET'){
  if(remote.file===null)return response(404,{});
  return response(200,{type:'file',encoding:'base64',content:Buffer.from(JSON.stringify(remote.file)).toString('base64'),sha:'sha'+remote.sha});
 }
 assert.equal(options.method,'PUT');
 const body=JSON.parse(options.body);
 assert.equal(body.branch,'main');
 if((remote.file!==null&&body.sha!=='sha'+remote.sha)||(remote.file===null&&body.sha!==undefined)){remote.conflicts++;return response(409,{});}
 const file=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
 assert.equal(file.version,2);assert(!JSON.stringify(file).includes('github_pat_'),'token leaked');
 remote.file=file;remote.sha++;
 if(remote.failAfterWrite){remote.failAfterWrite=false;throw Error('write acknowledged by server but lost response');}
 return response(200,{content:{sha:'sha'+remote.sha}});
}
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};}
function makeDevice(name,local=storage(),session=storage()){
 class El{
  constructor(){this.value='';this.textContent='';this.hidden=false;this.open=false;this.disabled=false;this.checked=false;this.children=[];this.style={};this.events={};this.attributes={};this.className='';}
  append(...args){this.children.push(...args);}
  replaceChildren(...args){this.children=args;}
  addEventListener(type,fn){this.events[type]=fn;}
  setAttribute(name,v){this.attributes[name]=v;}
  focus(){}scrollIntoView(){}
 }
 const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,new El());return nodes.get(id);};
 const document={getElementById:get,createElement:()=>new El(),querySelector:get,addEventListener(){},hidden:false};
 const context=vm.createContext({console,document,window:{innerWidth:390,addEventListener(){},prompt(){}},navigator:{},localStorage:local,sessionStorage:session,Date,Intl,TextEncoder,TextDecoder,Uint8Array,btoa,atob,AbortController,fetch:fakeFetch,crypto:{randomUUID},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,confirm:()=>true,alert:()=>{},Blob,URL});
 vm.runInContext(script,context);
 const run=code=>vm.runInContext(code,context);
 const connect=async(allowPublic=true)=>{get('owner-input').value='surajpjoshi';get('repo-input').value='car-wash-tracker';get('branch-input').value='main';get('device-input').value=name;get('token-input').value='github_pat_'+name;get('allow-public').checked=allowPublic;await get('connection-form').events.submit({preventDefault(){}});};
 return {run,get,connect,local,session};
}
(async()=>{
 const a=makeDevice('Mobile'),b=makeDevice('Laptop');
 assert.equal(a.run('data.settings.fee'),500);
 assert.equal(a.run('data.settings.startDay'),11);
 assert.equal(a.run('dateKey(cycleFor(day(2026,11,30),11))'),'2026-12-11');
 assert.equal(a.run('dateKey(endFor(cycleFor(day(2026,11,30),11),11))'),'2027-01-10');
 assert.equal(a.run('calculate(day(2026,11,11),day(2027,0,10),500,{},day(2026,11,30)).billable'),26);
 assert.equal(a.run('dateKey(startFor(2027,1,31))'),'2027-02-28');
 assert.equal(a.run('dateKey(startFor(2028,1,31))'),'2028-02-29');
 assert.equal(a.run('validateData('+JSON.stringify(template)+').version'),2);
 // A public destination cannot be connected without explicit acknowledgment.
 await a.connect(false);assert.equal(a.run('profile'),null);assert.equal(remote.file,null);
 assert(a.get('sync-meta').textContent.includes('public'));
 // Create the file in the shared public repository automatically and connect independently.
 await a.connect(true);assert.equal(a.run('state.knownFile'),true);assert.equal(a.get('sync-status').textContent,'Synced');
 await b.connect();assert.equal(b.get('sync-status').textContent,'Synced');
 const dates=a.run('datesIn(addDays(todayDate(),-7),todayDate()).filter(d=>d.getDay()!==0).slice(0,3).map(dateKey)');
 const [d1,d2,d3]=dates;
 a.run('toggle(parseDate('+JSON.stringify(d1)+'))');b.run('toggle(parseDate('+JSON.stringify(d2)+'))');
 assert.equal(a.run('state.pending.length'),1);assert.equal(b.run('state.pending.length'),1);
 await Promise.all([a.run('sync()'),b.run('sync()')]);
 assert.equal(remote.file.washed[d1],true);assert.equal(remote.file.washed[d2],true);
 assert(remote.conflicts>=1,'Concurrent conflict path not exercised');
 await a.run('sync()');assert.equal(a.run('data.washed['+JSON.stringify(d2)+']'),true);
 // Undo must explicitly survive a subsequent remote pull; different settings merge separately.
 a.run('toggle(parseDate('+JSON.stringify(d1)+'))');b.run("queueOps([op('setting','fee',650)])");
 await Promise.all([a.run('sync()'),b.run('sync()')]);
 assert.equal(remote.file.washed[d1],false);assert.equal(remote.file.settings.fee,650);
 await a.run('sync()');assert.equal(a.run('data.settings.fee'),650);
 // Offline changes remain in persistent queue; reload and reconnect later.
 remote.offline=true;a.run('toggle(parseDate('+JSON.stringify(d3)+'))');await a.run('sync()');
 assert.equal(a.run('state.pending.length'),1);assert(a.get('sync-status').textContent.includes('unavailable'));
 const aReload=makeDevice('Mobile',a.local,a.session);assert.equal(aReload.run('state.pending.length'),1);
 remote.offline=false;await aReload.run('sync()');assert.equal(remote.file.washed[d3],true);assert.equal(aReload.run('state.pending.length'),0);
 // A write succeeded but response was lost. Deduplication prevents a retry from undoing a later laptop edit.
 aReload.run('toggle(parseDate('+JSON.stringify(d3)+'))');remote.failAfterWrite=true;await aReload.run('sync()');
 assert.equal(remote.file.washed[d3],false);assert.equal(aReload.run('state.pending.length'),1);
 await b.run('sync()');b.run('toggle(parseDate('+JSON.stringify(d3)+'))');await b.run('sync()');
 await aReload.run('sync()');assert.equal(remote.file.washed[d3],true);
 // Payment is a snapshot, synchronized separately.
 await aReload.run('sync()');aReload.get('payment-action').events.click();await aReload.run('sync()');
 assert.equal(Object.keys(remote.file.payments).length,1);
 const p=Object.values(remote.file.payments)[0];assert.equal(p.fee,650);
 await b.run('sync()');assert.equal(Object.keys(b.run('data.payments')).length,1);
 // Empty/removed remote file must not silently overwrite a formerly synced file.
 const original=clone(remote.file);remote.file=null;await aReload.run('sync()');assert.equal(remote.file,null);assert(aReload.get('sync-status').textContent.includes('unavailable'));
 remote.file=original;
 // Continue supporting two-repository/private mode with no public consent.
 remote.public=false;await b.connect(false);assert.equal(b.get('sync-status').textContent,'Synced');
 // If a previously private repo becomes public, stop writes without consent.
 remote.public=true;b.run('toggle(parseDate('+JSON.stringify(d1)+'))');await b.run('sync()');
 assert.equal(b.run('state.pending.length'),1);assert.equal(remote.file.washed[d1],false);
 // Explicit consent unlocks public sync without deleting queued edits.
 await b.connect(true);assert.equal(b.run('state.pending.length'),0);assert.equal(remote.file.washed[d1],true);
 assert.equal(b.run('profile.allowPublic'),true);
 assert(b.get('sync-meta').textContent.includes('Public repository allowed'));
 assert(remote.requests.filter(x=>x.method==='PUT').every(x=>x.url.endsWith('/contents/data.json')),'app file was modified by tracker');
 // Confirm token persisted only in session storage (unless opt-in).
 assert(![...a.local.m.values()].some(v=>v.includes('github_pat_')));
 assert([...a.session.m.values()].some(v=>v.includes('github_pat_')));
 assert(!JSON.stringify(remote.file).includes('github_pat_'));
 console.log('PASS: default cycle, month boundaries, leap year, single-public-repository file creation after acknowledgment, two devices, concurrent SHA conflicts, undo, settings, offline queue after reload, lost write-response deduplication, payment snapshot, deleted-file protection, private-mode support, public consent on visibility change, session token isolation, data-only API writes.');
})().catch(e=>{console.error(e);process.exitCode=1;});
