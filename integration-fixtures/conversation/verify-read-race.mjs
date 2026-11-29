import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
const backend='/workspace/work/finance-conversation-synthetic';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const pg=createRequire(backend+'/local-conversation/package.json')('pg');
const name='finance-react-conversation-'+process.pid;const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8'}).trim();let server,vite,browser;
async function stop(child){child.kill();await once(child,'exit');}
async function bounded(promise, label) {
 let timer;
 try {return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out`)),10000);})]);}
 finally {clearTimeout(timer);}
}
try{
 docker('run','--rm','-d','--name',name,'-e','POSTGRES_PASSWORD=fixture-only','-e','POSTGRES_DB=conversation_fixture','-p','127.0.0.1::5432','postgres:16-alpine');
 const db=`postgres://postgres:fixture-only@127.0.0.1:${docker('port',name,'5432/tcp').split(':').pop()}/conversation_fixture`;let ready=false;
 for(let i=0;i<60;i++){const client=new pg.Client({connectionString:db});try{await client.connect();await client.end();ready=true;break;}catch{await new Promise(r=>setTimeout(r,250));}}assert.ok(ready);
 async function startServer(port){server=spawn(process.execPath,['local-conversation/server.mjs'],{cwd:backend,env:{...process.env,CONVERSATION_DATABASE_URL:db,CONVERSATION_PORT:port||'0'},stdio:['ignore','pipe','inherit']});const [v]=await once(server.stdout,'data');return v.toString().trim();}
 const target=await startServer();const port=new URL(target).port;
 vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5179','--strictPort'],{env:{...process.env,VITE_SYNTHETIC_CONVERSATION:'true',CONVERSATION_FIXTURE_TARGET:target},stdio:['ignore','pipe','inherit']});
 let available=false;for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:5179/app');if(r.ok){available=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(available,'vite did not start');
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage();
 await page.goto('http://127.0.0.1:5179/app');await page.getByRole('link',{name:'로컬 합성 대화 열기'}).click();await page.getByLabel('로컬 합성 사용자').selectOption('fixture-a');
 await page.getByLabel('이 대화를 저장할게요').check();await page.getByRole('button',{name:'새 대화'}).click();await page.getByText('저장할 대화를 만들었습니다.').waitFor();await page.getByLabel('질문').fill('사용자 A의 합성 질문');await page.getByRole('button',{name:'보내기'}).click();await page.getByText('나: 사용자 A의 합성 질문').waitFor();
 let release,observed,handled;const paused=new Promise(r=>release=r);const captured=new Promise(r=>observed=r);const handlerDone=new Promise(r=>handled=r);
 let resolveTerminal;const terminal=new Promise(r=>resolveTerminal=r);let heldRequest;
 page.on('requestfinished',request=>{if(request===heldRequest)resolveTerminal({kind:'delivered'});});
 page.on('requestfailed',request=>{if(request===heldRequest)resolveTerminal({kind:'canceled',error:request.failure()?.errorText});});
 await page.route('**/synthetic-conversations/*',async route=>{
  if(route.request().method()!=='GET')return route.continue();
  heldRequest=route.request();
  try {const response=await route.fetch();assert.equal(response.status(),200);observed();await paused;try{await route.fulfill({response});handled({kind:'fulfilled'});}catch(error){handled({kind:'fulfill_failed',error:String(error)});}}
  catch(error){handled({kind:'handler_failed',error:String(error)});}
 });
 await page.getByRole('button',{name:'저장된 대화'}).click();await bounded(captured,'A read capture');await page.getByRole('button',{name:'합성 사용자 로그아웃'}).click();await page.getByText('합성 사용자를 선택하세요.').waitFor();
 const bList=page.waitForResponse(r=>r.url().endsWith('/synthetic-conversations')&&r.request().headers()['x-fixture-actor']==='fixture-b');await page.getByLabel('로컬 합성 사용자').selectOption('fixture-b');const bResponse=await bList;assert.equal(bResponse.status(),200);assert.deepEqual(await bResponse.json(),[]);release();
 const outcome=await bounded(terminal,'A read terminal event');const handler=await bounded(handlerDone,'A read route handler');
 if(outcome.kind==='canceled'){assert.match(outcome.error ?? '',/ERR_ABORTED/);assert.ok(['fulfilled','fulfill_failed'].includes(handler.kind),JSON.stringify(handler));}
 else {assert.equal(outcome.kind,'delivered');assert.equal(handler.kind,'fulfilled');}
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await page.getByText('나: 사용자 A의 합성 질문').count(),0);assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 console.log(`A read terminal outcome: ${outcome.kind}${outcome.error ? ' '+outcome.error : ''}`);
 console.log('Delayed owner A read after fixture logout and switch to B: no A text or list item displayed PASS');

}finally{if(browser)await browser.close();if(vite)await stop(vite);if(server)await stop(server);try{docker('rm','-f',name);}catch{}}
