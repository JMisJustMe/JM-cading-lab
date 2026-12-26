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
  test.setTimeout(90_000); // 33 payload hash checks plus the mobile catalogue and historical links.
  const crypto=await import('node:crypto');
  await page.goto('./all-games.html?updates=1');
  await expect(page.locator('#showing')).toHaveText('21 / 153 shown');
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
  expect(next.entries).toHaveLength(2);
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
  await expect(page.locator('a[data-jm-previous="true"]')).toHaveCount(5);
  await page.locator('[data-filter="all"]').click();
  const old=page.locator('#grid article').filter({has:page.getByRole('heading',{name:'JM Combound Kinetics — v0.7 House Donor',exact:true})});
  await expect(old.locator('a[href="./?jm-play=combound"]')).toHaveCount(1);
});
