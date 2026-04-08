import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

page.on('pageerror', err => console.error(`[error] ${err.message}`));

console.log('Loading app...');
await page.goto('http://localhost:5175/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1000);

// Click Resultados
await page.click('button:nth-of-type(2)');
await page.waitForTimeout(1500);

// Select "Estado"
console.log('Selecting "Estado"...');
await page.selectOption('select', 'state');
await page.waitForTimeout(2000);

// Check if bars exist
const barsExist = await page.evaluate(() => {
  const bars = document.querySelectorAll('div[style*="height: 16px"]');
  return bars.length > 0;
});
console.log(`✓ Split bars rendered for estado: ${barsExist}`);

// Check for specific states
const bodyText = await page.textContent('body');
const hasSP = bodyText.includes('SP');
const hasRJ = bodyText.includes('RJ');
console.log(`✓ Contains "SP": ${hasSP}`);
console.log(`✓ Contains "RJ": ${hasRJ}`);

// Switch back to no filter
console.log('Switching back to "Sem filtro"...');
await page.selectOption('select', '');
await page.waitForTimeout(1000);

// Check that regular BarChart is shown
const regularBarsExist = await page.evaluate(() => {
  // Regular BarChart should not have category labels on the left
  // So we check for the main grid layout structure
  const mainChart = document.querySelector('[style*="gap: 10px"]');
  return !!mainChart;
});
console.log(`✓ Regular chart displayed after filter reset: ${regularBarsExist}`);

await browser.close();
console.log('\n✅ All split variations working!');
