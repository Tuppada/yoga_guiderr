import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        page.on('console', msg => console.log('\n[CONSOLE]', msg.text()));
        page.on('pageerror', err => console.log('\n[PAGEERROR]', err.message));

        await page.goto('http://localhost:5175/', { waitUntil: 'networkidle0' });
        
        await browser.close();
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
