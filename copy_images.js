const fs = require('fs');

try {
    fs.copyFileSync(
        'C:\\Users\\Shreya\\.gemini\\antigravity\\brain\\02966d9b-94ab-4def-b817-da0b585a12cd\\upward_salute_pose_1775067469673.png',
        'C:\\Users\\Shreya\\Desktop\\yoga website using ai\\upward_salute.png'
    );
    fs.copyFileSync(
        'C:\\Users\\Shreya\\.gemini\\antigravity\\brain\\02966d9b-94ab-4def-b817-da0b585a12cd\\warrior_ii_pose_1775067505508.png',
        'C:\\Users\\Shreya\\Desktop\\yoga website using ai\\warrior_ii.png'
    );
    console.log("Images successful copied!");
} catch (e) {
    console.error("Error copying images:", e);
}
