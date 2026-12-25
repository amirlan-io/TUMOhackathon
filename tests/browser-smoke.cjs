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
      await page.getByLabel('Мой профиль',{exact:true}).filter({visible:true}).first().click();
      await page.getByText('Выйти',{exact:true}).click();
      await page.locator('form').waitFor();
    }
    await page.goto(base);
    await signIn(regular);
    await other.goto(base);
    await other.locator('.hero').waitFor();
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
