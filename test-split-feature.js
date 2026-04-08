import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

const logs = [];
const errors = [];

page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', err => errors.push(err.message));

console.log('Loading app...');
await page.goto('http://localhost:5175/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

console.log('\n=== Console logs ===');
logs.slice(0, 20).forEach(l => console.log(l));

if (errors.length > 0) {
  console.log('\n=== Errors ===');
  errors.forEach(e => console.error(e));
}

// Check page content
const pageText = await page.textContent('body');
const hasResults = pageText.includes('Resultados');
console.log(`\n✓ "Resultados" text visible: ${hasResults}`);

const buttons = await page.locator('button').allTextContents();
console.log(`✓ Buttons: ${buttons.join(', ')}`);

await browser.close();
