import {test} from '@playwright/test';
import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync(new URL('../checklist-69.json',import.meta.url),'utf8'));
for(const r of rows.filter(r=>r.mode==='manual-required'))test(r.id+' '+r.name+' — NOT AUTOMATED',async({},info)=>{test.skip(true,r.remaining);});
