import puppeteer from 'puppeteer';

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        page.on('dialog', async dialog => {
            console.log('DIALOG OPENED:', dialog.type(), dialog.message());
            await dialog.dismiss();
        });

        page.on('console', msg => console.log('\n[CONSOLE]', msg.text()));

        await page.goto('http://localhost:5175/');
        
        // Let's hook alert specifically
        await page.evaluateOnNewDocument(() => {
            window.alert = (msg) => { console.log("ALERT WAS POPPED:", msg); };
        });

        await page.type('#username', 'headless4');
        await page.type('#age', '28');
        await page.select('#health-problem', 'back_pain');
        
        await page.click('button[type="submit"]');
        await new Promise(r => setTimeout(r, 2000));
        
        const isHidden = await page.$eval('#dashboard-section', el => el.className);
        console.log("Dashboard classes:", isHidden);
        
        await browser.close();
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
