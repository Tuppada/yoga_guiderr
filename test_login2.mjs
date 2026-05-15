import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        page.on('console', msg => console.log('\n[BROWSER CONSOLE]', msg.text()));
        page.on('pageerror', error => console.log('\n[BROWSER ERROR]', error.message));
        page.on('requestfailed', request => console.log('\n[NETWORK ERROR]', request.url()));

        await page.goto('http://localhost:5175/', { waitUntil: 'networkidle2' });
        
        await page.type('#username', 'headless_test2');
        await page.type('#age', '28');
        await page.select('#health-problem', 'back_pain');
        
        await page.click('button[type="submit"]');
        
        await new Promise(r => setTimeout(r, 2000));
        
        const isHidden = await page.$eval('#dashboard-section', el => el.classList.contains('hidden'));
        console.log("Is dashboard hidden?", isHidden);
        
        // Output any final error text if shown
        const isAlert = await page.evaluate(() => window.alertMsg || null);
        if (isAlert) console.log("ALERT:", isAlert);
        
        await browser.close();
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
