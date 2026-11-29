import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const env={...process.env};delete env.VITE_SYNTHETIC_CONVERSATION;delete env.CONVERSATION_FIXTURE_TARGET;
const vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5180','--strictPort'],{env,stdio:['ignore','pipe','pipe']});let browser;
try{let available=false;for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:5180/app')).ok){available=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(available);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage();await page.goto('http://127.0.0.1:5180/app');await page.waitForLoadState('networkidle');assert.equal(await page.getByRole('link',{name:'로컬 합성 대화 열기'}).count(),0);await page.goto('http://127.0.0.1:5180/app/synthetic-conversation');await page.waitForLoadState('networkidle');assert.equal(await page.getByRole('heading',{name:'대화 합성 실험'}).count(),0);console.log('Flag-off app navigation and direct route disabled PASS');
}finally{if(browser)await browser.close();vite.kill();await once(vite,'exit');}
