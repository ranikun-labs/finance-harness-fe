import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
const backend='/workspace/work/finance-conversation-synthetic';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const pg=createRequire(backend+'/local-conversation/package.json')('pg');
const name='finance-react-conversation-'+process.pid;const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8'}).trim();let server,vite,browser;
async function stop(child){child.kill();await once(child,'exit');}
try{
 docker('run','--rm','-d','--name',name,'-e','POSTGRES_PASSWORD=fixture-only','-e','POSTGRES_DB=conversation_fixture','-p','127.0.0.1::5432','postgres:16-alpine');
 const db=`postgres://postgres:fixture-only@127.0.0.1:${docker('port',name,'5432/tcp').split(':').pop()}/conversation_fixture`;let ready=false;
 for(let i=0;i<60;i++){const client=new pg.Client({connectionString:db});try{await client.connect();await client.end();ready=true;break;}catch{await new Promise(r=>setTimeout(r,250));}}assert.ok(ready);
 async function startServer(port){server=spawn(process.execPath,['local-conversation/server.mjs'],{cwd:backend,env:{...process.env,CONVERSATION_DATABASE_URL:db,CONVERSATION_PORT:port||'0'},stdio:['ignore','pipe','inherit']});const [v]=await once(server.stdout,'data');return v.toString().trim();}
 const target=await startServer();const port=new URL(target).port;
 vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5179','--strictPort'],{env:{...process.env,VITE_SYNTHETIC_CONVERSATION:'true',CONVERSATION_FIXTURE_TARGET:target},stdio:['ignore','pipe','inherit']});
 let available=false;for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:5179/app');if(r.ok){available=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(available,'vite did not start');
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage();
 await page.goto('http://127.0.0.1:5179/app');await page.getByRole('link',{name:'로컬 합성 대화 열기'}).click();await page.getByText('합성 사용자를 선택하세요.').waitFor();assert.equal(await page.evaluate(async()=> (await fetch('/synthetic-conversations')).status),401);await page.getByLabel('로컬 합성 사용자').selectOption('fixture-a');await page.getByRole('heading',{name:'대화 합성 실험'}).waitFor();await page.getByRole('button',{name:'새 대화'}).click();await page.getByLabel('질문').fill('임시 질문');await page.getByRole('button',{name:'보내기'}).click();await page.getByText('나: 임시 질문').waitFor();assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 await page.getByLabel('이 대화를 저장할게요').check();await page.getByRole('button',{name:'새 대화'}).click();await page.getByText('저장할 대화를 만들었습니다.').waitFor();await page.getByLabel('질문').fill('금리와 채권의 관계는?');await page.getByRole('button',{name:'보내기'}).click();await page.getByText('나: 금리와 채권의 관계는?').waitFor();await page.getByText('답변: 합성 예시 답변입니다. 실제 금융 분석이 아닙니다.').waitFor();
 await page.getByLabel('로컬 합성 사용자').selectOption('fixture-b');await page.getByRole('heading',{name:'대화 합성 실험'}).waitFor();await page.waitForTimeout(200);assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);assert.equal(await page.getByText('나: 금리와 채권의 관계는?').count(),0);
 await page.getByLabel('로컬 합성 사용자').selectOption('fixture-c');await page.waitForTimeout(200);assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 await page.getByRole('button',{name:'합성 사용자 로그아웃'}).click();await page.getByText('합성 사용자를 선택하세요.').waitFor();await page.reload();await page.getByText('합성 사용자를 선택하세요.').waitFor();assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 await page.getByLabel('로컬 합성 사용자').selectOption('fixture-a');await stop(server);server=null;await startServer(port);await page.reload();await page.getByRole('button',{name:'저장된 대화'}).click();await page.getByText('나: 금리와 채권의 관계는?').waitFor();await page.getByRole('button',{name:'삭제'}).click();await page.getByText('대화를 삭제했습니다.').waitFor();assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 // Hold a successful message response after the backend commits it, then switch identity.
 // The old run must not dispatch completion or display its result under the new actor.
 await page.getByLabel('이 대화를 저장할게요').check();await page.getByRole('button',{name:'새 대화'}).click();await page.getByText('저장할 대화를 만들었습니다.').waitFor();
 let release;const paused=new Promise(r=>{release=r;});let observed;const captured=new Promise(r=>{observed=r;});let completions=0;
 await page.route('**/synthetic-conversations/*/complete', async route=>{completions++;await route.continue();});
 await page.route('**/synthetic-conversations/*/messages', async route=>{const response=await route.fetch();observed();await paused;try{await route.fulfill({response});}catch{}});
 await page.getByLabel('질문').fill('지연된 합성 질문');await page.getByRole('button',{name:'보내기'}).click();await captured;
 await page.getByLabel('로컬 합성 사용자').selectOption('fixture-b');await page.getByRole('heading',{name:'대화 합성 실험'}).waitFor();release();await page.waitForTimeout(500);
 assert.equal(completions,0);assert.equal(await page.getByText('나: 지연된 합성 질문').count(),0);assert.equal(await page.getByRole('button',{name:'저장된 대화'}).count(),0);
 console.log('Identity switch after admitted mutation: stale completion not dispatched and content not exposed PASS');
 console.log('Finance app route/React/Vite proxy → local PostgreSQL: temporary, opt-in, identity switch/logout isolation, restart/resume, delete PASS');
}finally{if(browser)await browser.close();if(vite)await stop(vite);if(server)await stop(server);try{docker('rm','-f',name);}catch{}}
