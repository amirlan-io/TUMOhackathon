// Optional smoke test. Run after building dist, with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {chromium} = require('playwright');
const read = name => readFileSync(join(__dirname,'..','data',name),'utf8');
const data = JSON.parse(read('tumo_demo_data.json'));
const accounts = read('accounts.csv').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
const starters = data.learners.filter(l=>!l.skills);
const regular = data.learners.find(l=>l.skills);

async function smoke(){
  const {makeServer} = await import('../backend/server.mjs');
  const server = makeServer();
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined});
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base = 'http://127.0.0.1:'+server.address().port;
    const context = await browser.newContext({viewport:{width:375,height:812}});
    context.setDefaultTimeout(8000);
    const page = await context.newPage();
    const other = await context.newPage();
    async function signIn(learner){
      const [,username,password] = accounts.find(([id])=>id===learner.learner_id);
      await page.locator('[name=username]').fill(username);
      await page.locator('[name=password]').fill(password);
      await page.locator('form button').click();
      await page.locator('.hero').waitFor();
    }
    async function signOut(){
      await page.getByRole('button',{name:/^Мой профиль/}).filter({visible:true}).first().click();
      await page.getByText('Выйти',{exact:true}).click();
      await page.locator('form').waitFor();
    }
    await page.goto(base);
    await signIn(regular);
    await other.goto(base);
    await other.locator('.hero').waitFor();
    // Keep each label bound to the same record across reloads and deletion.
    await page.goto(base+'/#share');
    const create = async () => {
      const response=page.waitForResponse(r=>r.url()===base+'/api/parent-links' && r.request().method()==='POST');
      await page.getByText('Создать ссылку',{exact:true}).click();
      const {path}=await (await response).json();
      const card=page.locator('.share article').filter({has:page.locator('a[href="'+base+path+'"]')});
      const label=await card.locator('h3').textContent();
      return {label,path};
    };
    const first=await create();
    const second=await create();
    assert.notEqual(first.label,second.label);
    const titles=()=>page.locator('.share article h3').allTextContents();
    const before=await titles();
    await page.reload();
    await page.locator('.share article').nth(1).waitFor();
    assert.deepEqual(await titles(),before);
    const revoke=async record=>{
      const card=page.locator('.share article').filter({hasText:record.label});
      await card.getByText('Отозвать',{exact:true}).click();
      assert.ok((await card.getByRole('status').innerText()).includes(record.label.split(' · ')[1]));
      await card.getByText('Подтвердить отзыв',{exact:true}).click();
      await card.waitFor({state:'detached'});
    };
    const parent=await browser.newContext({viewport:{width:375,height:812}});
    const status=async record=>(await parent.request.get(base+'/api/parent/'+record.path.split('#')[1])).status();
    await revoke(second);
    assert.equal(await status(second),404);
    assert.equal(await status(first),200);
    assert.deepEqual(await titles(),[first.label]);
    await revoke(first);
    assert.equal(await status(first),404);
    await parent.close();
    console.log('PASS two parent links, stable labels, selective revocation at 375px');
    await signOut();
    await other.locator('form').waitFor();
    assert.equal(await other.locator('.campus').count(),0);
    assert.equal((await other.request.get(base+'/api/me')).status(),401);
    assert.ok(starters.length);
    for(const learner of starters){
      await signIn(learner);
      await other.bringToFront();
      assert.equal(await other.locator('.campus').count(),0);
      await page.bringToFront();
      const passed = new Set(data.activity_attempts.filter(t=>t.learner_id===learner.learner_id && t.status==='Award').map(t=>t.activity_id));
      const titles = data.activities.filter(a=>passed.has(a.activity_id)).map(a=>a.title).sort();
      await page.goto(base+'/#portfolio');
      await page.locator('.portfolio').waitFor();
      assert.deepEqual((await page.locator('.portfolio .direction b').allTextContents()).sort(),titles);
      await page.goto(base+'/#exercises');
      await page.locator('.activityPage').waitFor();
      assert.equal(await page.locator('.activityPage .Award').count(),titles.length);
      await signOut();
    }
    console.log('PASS cross-tab logout, account switch, onboarding exercises and portfolio');
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}
smoke().catch(error=>{console.error(error);process.exitCode=1;});
