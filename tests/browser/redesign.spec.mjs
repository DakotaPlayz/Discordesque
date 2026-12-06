import {test,expect} from '@playwright/test';
import {home,channel,dm,you,sendMessage} from './fixture.mjs';
test('approved three tabs, server rail, and centralized settings',async({page})=>{
 await home(page);const nav=page.getByRole('navigation',{name:'Main navigation'});
 await expect(nav.getByRole('button')).toHaveCount(3);
 await expect(nav.getByRole('button',{name:'Home',exact:true})).toHaveCount(0);
 await nav.getByRole('button',{name:'Spaces',exact:true}).click();
 await expect(page.getByRole('navigation',{name:'Community navigation'}).getByRole('button',{name:'Test community'})).toBeVisible();
 await you(page);await expect(page.getByRole('button',{name:'Appearance Studio',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'All settings'})).toBeVisible();
});
for(const kind of ['dm','channel'])test('rounded aligned message bubbles '+kind,async({page})=>{
 await home(page);if(kind==='dm')await dm(page);else await channel(page);
 await expect(page.locator('article.message.next-own').first()).toBeVisible();
 const own=page.locator('article.message.next-own .message-content').first();
 const incoming=page.locator('article.message:not(.next-own) .message-content').first();
 await expect(incoming).toBeVisible();
 await expect(own).toHaveCSS('border-bottom-right-radius','6px');
 await expect(incoming).toHaveCSS('border-bottom-left-radius','6px');
 await expect(page.locator('article.message.next-own').first()).toHaveCSS('justify-content','flex-end');
 await expect(page.locator('[aria-label="Read"],[aria-label="Delivered"],[data-read-receipt]')).toHaveCount(0);
 await sendMessage(page,'Beta bubble test',kind==='dm');
});
