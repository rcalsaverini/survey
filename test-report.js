import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();

// Enable console logging
page.on('console', msg => console.log(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', err => console.error(`[error] ${err}`));

// Load report from file
const reportPath = 'file://' + process.cwd() + '/report.html';
console.log(`Loading ${reportPath}`);
await page.goto(reportPath);

// Wait a bit for charts to render
await page.waitForTimeout(2000);

// Check if Plotly is available
const plotlyStatus = await page.evaluate(() => {
  if (typeof Plotly === 'undefined') return 'Plotly NOT loaded';
  if (!Plotly.newPlot) return 'Plotly loaded but newPlot missing';
  return 'Plotly fully loaded';
});
console.log('Plotly status:', plotlyStatus);

// Check for chart errors in console
const pageErrors = await page.evaluate(() => window.__pageErrors || 'none');
console.log('Page errors:', pageErrors);

// Check age chart specifically
const ageChartInfo = await page.evaluate(() => {
  const el = document.getElementById('chart-age');
  if (!el) return { error: 'div not found' };
  const hasContent = el.innerHTML.length > 0;
  const childCount = el.children.length;
  return { found: true, hasContent, childCount, innerHTML_sample: el.innerHTML.substring(0, 100) };
});
console.log('Age chart info:', ageChartInfo);

await browser.close();
