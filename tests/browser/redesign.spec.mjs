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

for(const kind of ['dm','channel'])test('mobile visual geometry and compact short bubble '+kind,async({page},info)=>{
 test.skip(info.project.name!=='mobile','mobile layout only');
 await home(page);if(kind==='dm')await dm(page);else await channel(page);
 await sendMessage(page,'Yo',kind==='dm');
 const chat=page.locator('.app-shell > .chat');
 const shell=page.locator('.app-shell');
 await expect(shell).not.toHaveClass(/show-sidebar/);
 await expect(page.locator('.app-shell > .channel-sidebar')).toHaveCSS('visibility','hidden');
 const frame=await shell.boundingBox(), pane=await chat.boundingBox();
 expect(Math.abs(pane.x-frame.x)).toBeLessThanOrEqual(1);
 expect(Math.abs(pane.width-frame.width)).toBeLessThanOrEqual(1);
 const header=page.locator('.next-floating-header');
 await expect(header.getByText('Mirlume',{exact:true})).toBeVisible();
 for(const selector of ['.next-floating-brand','.next-mobile-profile','.chat-header','.composer-area','.next-mobile-nav']){
   const box=await page.locator(selector).boundingBox();
   expect(box.x).toBeGreaterThanOrEqual(frame.x-1);
   expect(box.x+box.width).toBeLessThanOrEqual(frame.x+frame.width+1);
   expect(box.y+box.height).toBeLessThanOrEqual(frame.y+frame.height+1);
 }
 const row=page.locator('article.message.next-own').filter({has:page.locator('.message-body').getByText('Yo',{exact:true})});
 const bubble=row.locator('.message-content');
 await expect(bubble).toBeVisible();
 expect((await bubble.boundingBox()).width).toBeLessThan(85);
 await expect(row.locator('.message-profile-trigger')).toHaveCount(0);
 await expect(bubble.locator('time,.next-message-actions,.next-reactions')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Conversation tools'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Saved (0)'})).not.toBeVisible();
 await page.getByRole('button',{name:'Conversation tools'}).click();
 await expect(page.getByRole('button',{name:'Saved (0)'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Pins (0)'})).toBeVisible();
 await page.getByRole('button',{name:'Conversation tools'}).click();
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 await expect(nav.locator('[aria-current=page]')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await page.screenshot({path:info.outputPath(kind+'-mobile-visual.png'),animations:'disabled'});
 await info.attach(kind+' mobile visual',{path:info.outputPath(kind+'-mobile-visual.png'),contentType:'image/png'});
});
