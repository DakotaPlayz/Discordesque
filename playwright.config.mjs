import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',
 timeout:45000,
 fullyParallel:true,
 retries:0,
 reporter:[['list'],['html',{open:'never'}],['junit',{outputFile:'test-results/junit.xml'}]],
 use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure',video:'retain-on-failure'},
 projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}],
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:false,env:{VITE_SUPABASE_URL:'https://mirlume-test.invalid',VITE_SUPABASE_ANON_KEY:'synthetic-test-key',VITE_ATTACHMENT_SERVER_URL:'https://mirlume-files.invalid'}}
});
