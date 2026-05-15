import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        page.on('console', msg => console.log('\n[CONSOLE]', msg.text()));
        page.on('pageerror', err => console.log('\n[PAGEERROR]', err.message));

        await page.goto('http://localhost:5175/', { waitUntil: 'networkidle0' });
        
        await page.type('#username', 'testxyz');
        await page.type('#age', '28');
        await page.select('#health-problem', 'back_pain');
        
        await page.click('button[type="submit"]');
        await new Promise(r => setTimeout(r, 2000));
        
        await page.screenshot({ path: 'debug.png', fullPage: true });

        // Also check if any form elements have validation messages
        const validationMsg = await page.$eval('#username', el => el.validationMessage);
        console.log("Username validation:", validationMsg);

        await browser.close();
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
