import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        page.on('response', resp => {
            if (!resp.ok() && resp.status() >= 400) {
                console.log('HTTP ERROR:', resp.status(), resp.url());
            }
        });

        await page.goto('http://localhost:5175/');
        await page.type('#username', 'headless3');
        await page.type('#age', '28');
        await page.click('button[type="submit"]');
        
        await new Promise(r => setTimeout(r, 2000));
        await browser.close();
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
