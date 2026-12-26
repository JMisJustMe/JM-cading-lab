import { test, expect } from '@playwright/test';

// CP22 preserves the original mounted House and the separately sourced A–Z.
// Browser proof is not a claim of owner-device acceptance or full game release.
test('@cp22 native catalogue works without service-worker injection', async ({ page }) => {
  await page.route('**/sw.js*', route => route.abort());
  await page.goto('./');
  await expect(page.locator('#status')).toHaveText('22 MOUNTED ROOMS', { timeout: 45_000 });
  await expect(page.locator('#mountedStat')).toHaveText('22');
  await expect(page.locator('#expectedStat')).toHaveText('24');
  await expect(page.locator('#houseNav button[data-view="catalogue-current"]')).toHaveCount(1);
  await page.locator('#houseNav button[data-view="catalogue-current"]').click();
  await expect(page.locator('#view-catalogue-current')).toBeVisible();

  const frame=page.frameLocator('#wholeGamesCatalogueFrame');
  await expect(frame.locator('#statAll')).toHaveText('153', { timeout: 30_000 });
  const linked=Number(await frame.locator('#statDoors').innerText());
  const unlinked=Number(await frame.locator('#statNoDoors').innerText());
  expect(linked).toBe(40);
  expect(unlinked).toBe(113);
  expect(linked+unlinked).toBe(153);

  await frame.locator('[data-filter="unlinked"]').click();
  await expect(frame.locator('#showing')).toHaveText('113 / 153 shown');
  await frame.locator('[data-filter="all"]').click();
  await frame.locator('#search').fill('FTR First-Person');
  await expect(frame.locator('#grid h3').filter({hasText:'FTR First-Person'})).toHaveCount(1);
  // A public catalogue record must not be misreported as a mounted room.
  await expect(page.locator('#status')).toHaveText('22 MOUNTED ROOMS');
});

test('@cp22 Rooms can search the entire Estate without inventing player doors', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#status')).toHaveText('22 MOUNTED ROOMS',{timeout:45_000});
  await page.locator('#houseNav button[data-view="rooms"]').click();
  await expect(page.locator('#view-rooms')).toBeVisible();
  await page.locator('#roomWholeGamesQuery').fill('LightLites');
  await page.locator('#roomWholeGamesQuery').press('Enter');
  await expect(page).toHaveURL(/all-games\.html\?q=LightLites/);
  await expect(page.locator('#search')).toHaveValue('LightLites');
  await expect(page.locator('#grid h3').filter({hasText:'LightLites / LL'})).toHaveCount(1);
  await expect(page.locator('#grid h3').filter({hasText:'LightLites / LL'}).locator('xpath=ancestor::article')).toContainText('PLAY UPDATED · CP05');
});

// The original catalogue is the front door for the approved 25 December browser play carriers.
test('@cp22 published upgrades use the exact approved payloads and preserve earlier doors', async ({page,request})=>{
  test.setTimeout(90_000); // 39 payload hash checks plus the mobile catalogue and historical links.
  const crypto=await import('node:crypto');
  await page.goto('./all-games.html?updates=1');
  await expect(page.locator('#showing')).toHaveText('26 / 153 shown');
  const response=await request.get('./updates/20261225/PUBLIC_MANIFEST.json');
  expect(response.ok()).toBe(true);
  const manifest=await response.json();
  expect(manifest.entries).toHaveLength(19);
  for(const entry of manifest.entries){
    const card=page.locator('#grid article').filter({has:page.getByRole('heading',{name:entry.catalogue_name,exact:true})});
    await expect(card).toHaveCount(1);
    await expect(card.locator('a.open').first()).toHaveAttribute('href',entry.url);
    for(const file of entry.files){
      const res=await request.get('./'+file.path.replace(/^games-beyond\//,''));
      expect(res.ok()).toBe(true);
      const body=await res.body();
      expect(body.length).toBe(file.bytes);
      expect(crypto.createHash('sha256').update(body).digest('hex')).toBe(file.sha256);
    }
  }
  const nextResponse=await request.get('./updates/20261226/PUBLIC_MANIFEST.json');
  expect(nextResponse.ok()).toBe(true);
  const next=await nextResponse.json();
  expect(next.entries).toHaveLength(7);
  for(const entry of next.entries){
    const card=page.locator('#grid article').filter({has:page.getByRole('heading',{name:entry.catalogue_name,exact:true})});
    await expect(card).toHaveCount(1);
    await expect(card.locator('a.open').first()).toHaveAttribute('href',entry.url);
    for(const file of entry.files){
      const res=await request.get('./'+file.path.replace(/^games-beyond\//,''));
      expect(res.ok()).toBe(true);
      const body=await res.body();
      expect(body.length).toBe(file.bytes);
      expect(crypto.createHash('sha256').update(body).digest('hex')).toBe(file.sha256);
    }
  }
  await expect(page.locator('a[data-jm-previous="true"]')).toHaveCount(10);
  await page.locator('[data-filter="all"]').click();
  const old=page.locator('#grid article').filter({has:page.getByRole('heading',{name:'JM Combound Kinetics — v0.7 House Donor',exact:true})});
  await expect(old.locator('a[href="./?jm-play=combound"]')).toHaveCount(1);
});


// Exact receiving body; no altered gameplay fixtures or synthetic score claims.
test('@cp22 128 Hand Football preserves original route and native match contact',async({page})=>{
  await page.goto('./all-games.html?updates=1');
  const card=page.locator('#grid article').filter({has:page.getByRole('heading',{name:'128 Hand Football',exact:true})});
  await expect(card).toHaveCount(1);
  await expect(card.locator('a[data-jm-previous="true"]')).toHaveAttribute('href',/128_HAND_FOOTBALL_v0_8_SQUAD_ROLES_MATCH_SHAPES.html/);
  await card.locator('a.open').first().click();
  await expect(page.locator('#jm128Start')).toBeVisible();
  await page.waitForFunction(()=>window.__JM128_R2__?.snapshot.field.w>200);
  const frozen=await page.evaluate(()=>window.__JM128_R2__.snapshot.ball);
  await page.waitForTimeout(350);
  expect(await page.evaluate(()=>window.__JM128_R2__.snapshot.ball)).toEqual(frozen);
  await page.locator('[data-role="finisher"]').click();
  await page.locator('[data-shape="tight"]').click();
  await page.locator('#jm128Start').click();
  const state=await page.evaluate(()=>window.__JM128_R2__.snapshot);
  expect(state.role).toBe('finisher');expect(state.shape).toBe('tight');expect(state.score).toEqual([0,0]);
  expect(await page.locator('#contactDock').evaluate(e=>e.getBoundingClientRect().top>=document.querySelector('#pitch').getBoundingClientRect().bottom-1)).toBeTruthy();
  await page.keyboard.down('ArrowUp');await page.waitForTimeout(250);await page.keyboard.up('ArrowUp');
  expect((await page.evaluate(()=>window.__JM128_R2__.snapshot)).hand.y).toBeLessThan(state.hand.y);
  await page.locator('#matchPause').click();
  const paused=await page.evaluate(()=>window.__JM128_R2__.snapshot);
  await page.waitForTimeout(200);
  expect((await page.evaluate(()=>window.__JM128_R2__.snapshot)).ball).toEqual(paused.ball);
  await page.locator('#matchPause').click();
  await page.reload();
  expect((await page.evaluate(()=>window.__JM128_R2__.snapshot)).role).toBe('finisher');
});


// Final four independent source-backed public descendants; older exact doors remain.
test('@cp22 December final four retain previous authored doors and boot native recipients', async ({page})=>{
  test.setTimeout(90000);
  const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
  const rows=[
    ['JM Rim Route','./?jm-play=rim-route','/rim-route/JM_RIM_ROUTE_V082_R2_WHOLE_COURT.html'],
    ['Dead Reckon','./?jm-play=dead-reckon','/dead-reckon/JM_DEAD_RECKON_V09_R1_CONTACT.html'],
    ['FUTARIZED','../estate-publication/apps-tools-games/games/futarized-v3.1/index.html','/futarized-v31-r4/index.html'],
    ['JM Western Sniper PvP','./?jm-play=western-sniper','/western-sniper/JM_WESTERN_SNIPER_V05_R1_CONTACT.html']
  ];
  for (const [name,old,url] of rows){
    await page.goto('./all-games.html?updates=1');
    const card=page.locator('#grid article').filter({has:page.getByRole('heading',{name,exact:true})});
    await expect(card).toHaveCount(1);
    await expect(card.locator('[data-jm-previous="true"]')).toHaveAttribute('href',old);
    await card.locator('a.open').first().click();
    expect(page.url()).toContain(url);
    if(name==='JM Rim Route'){
      await page.locator('#startBtn').click();
      await page.waitForFunction(()=>window.__JM_RIM_ROUTE__?.state.phase==='playing');
      await expect(page.locator('#game')).toBeVisible();
      await page.locator('#pauseBtn').click();
      await expect(page.locator('#pauseOverlay')).toBeVisible();
    }else if(name==='Dead Reckon'){
      await page.waitForFunction(()=>!!window.JM_DEAD_RECKON_CONTACT_R1);
      await page.locator('#modeBtn').click();
      await page.waitForFunction(()=>window.JM_DEAD_RECKON_CONTACT_R1.snapshot().active);
      await expect(page.locator('#game')).toBeVisible();
      await page.locator('#pauseBtn').click();
      await page.waitForFunction(()=>window.JM_DEAD_RECKON_CONTACT_R1.snapshot().paused);
    }else if(name==='FUTARIZED'){
      await page.locator('a[href="FUTARIZED_PART_I_LIVING_REFIT.html"]').click();
      await page.locator('#beginBtn').click();
      await expect(page.locator('#sourceCanvas')).toBeVisible();
      await page.locator('#sourceNudge').click();
      await page.goto('./updates/20261226/futarized-v31-r4/index.html');
      await page.locator('a[href="FUTARIZED_PART_II_FUTARIAN_FIELD.html"]').click();
      await page.locator('#startBtn').click();
      await expect(page.locator('#startOverlay')).toBeHidden();
      await expect(page.locator('#game')).toBeVisible();
    }else{
      await page.waitForFunction(()=>!!window.JM_WESTERN_R1_CONTACT);
      await page.locator('#modeBtn').click();
      await page.waitForFunction(()=>window.JM_WESTERN_R1_CONTACT.snapshot().roundActive);
      await expect(page.locator('#game')).toBeVisible();
      await page.locator('#pauseBtn').click();
      await page.waitForFunction(()=>window.JM_WESTERN_R1_CONTACT.snapshot().paused);
    }
  }
  expect(errors).toEqual([]);
});
