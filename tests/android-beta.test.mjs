import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('beta Android is isolated and production identity remains unchanged',()=>{
 const config=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
 const workflow=fs.readFileSync('.github/workflows/android.yml','utf8');
 const notice=fs.readFileSync('src/components/AndroidUpdateNotice.jsx','utf8');
 assert.equal(config.appId,'io.mirlume.chat');
 assert.match(workflow,/Isolate beta application identity/);
 assert.match(workflow,/applicationId "io\.mirlume\.chat\.beta"/);
 assert.match(workflow,/Verify isolated beta APK identity/);
 assert.match(workflow,/application-label:'Mirlume Beta'/);
 assert.match(notice,/VITE_MIRLUME_BETA/);
});
