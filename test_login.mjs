import puppeteer from 'puppeteer';

(async () => {
    try {
        console.log("Launching browser...");
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();
        
        // Let's capture JS console logs
        page.on('console', msg => console.log('\n[BROWSER CONSOLE]', msg.type(), msg.text()));
        page.on('pageerror', error => console.log('\n[BROWSER ERROR]', error.message));
        page.on('requestfailed', request => console.log('\n[NETWORK ERROR]', request.url(), request.failure().errorText));

        console.log("Navigating to http://localhost:5173...");
        await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
        
        console.log("Filling Step 1...");
        await page.type('#username', 'headless_test');
        await page.type('#age', '28');
        await page.select('#health-problem', 'back_pain');
        await page.click('.next-step-btn');
        await new Promise(r => setTimeout(r, 500));

        console.log("Filling Step 2...");
        await page.click('input[name="condition"][value="None"]');
        await page.click('.next-step-btn');
        await new Promise(r => setTimeout(r, 500));

        console.log("Filling Step 3...");
        await page.click('input[name="surgery"][value="None"]');
        await page.click('.next-step-btn');
        await new Promise(r => setTimeout(r, 500));

        console.log("Filling Step 4...");
        await page.click('.next-step-btn');
        await new Promise(r => setTimeout(r, 500));

        console.log("Submitting Step 5...");
        await page.click('#submit-profile-btn');
        
        await new Promise(r => setTimeout(r, 5000));
        
        console.log("Checking if dashboard is visible...");
        const isHidden = await page.$eval('#dashboard-section', el => el.classList.contains('hidden'));
        console.log("Is dashboard hidden?", isHidden);
        
        if (!isHidden) {
            console.log("✓ LOGIN SUCCESSFUL - Dashboard is now visible!");
        } else {
            console.log("✗ LOGIN FAILED - Dashboard is still hidden");
            // Check for error messages
            const errorText = await page.$eval('body', el => el.innerText);
            console.log("Page content:", errorText.substring(0, 500));
        }
        
        await browser.close();
        console.log("Test complete.");
    } catch (e) {
        console.error("Test script failed:", e);
    }
})();
