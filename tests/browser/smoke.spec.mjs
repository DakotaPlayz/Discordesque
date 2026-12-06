import {test,expect} from '@playwright/test';
const uid='11111111-1111-4111-8111-111111111111';
const user={id:uid,aud:'authenticated',role:'authenticated',email:'tester@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const profile={id:uid,display_name:'Automation Tester',bio:'',status_text:'',pronouns:'',accent_color:'#75DCC2'};
async function fixture(page,signedIn=false){
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='127.0.0.1')return route.continue();
  if(u.hostname!=='mirlume-test.invalid')return route.abort();
  const path=u.pathname;
  const request=route.request();
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
  const send=(json,status=200)=>route.fulfill({status,headers,body:JSON.stringify(json)});
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path.endsWith('/token'))return send({access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user});
  if(path.endsWith('/logout'))return route.fulfill({status:204,headers});
  if(path.endsWith('/user'))return send(user);
  if(path.includes('/rest/v1/')){
   const single=(request.headers().accept||'').includes('vnd.pgrst.object');
   if(path.endsWith('/profiles'))return send(single?profile:[profile]);
   return send(single?null:[]);
  }
  return send({});
 });
 if(signedIn)await page.addInitScript(({user})=>localStorage.setItem('sb-mirlume-test-auth-token',JSON.stringify({access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user})),{user});
}
test('sign-in screen renders and registration toggle works',async({page})=>{
 await fixture(page);await page.goto('/');
 await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
 await expect(page.locator('#email')).toBeVisible();await expect(page.locator('#password')).toBeVisible();
 await page.getByRole('button',{name:'Create an account'}).click();
 await expect(page.getByRole('heading',{name:'Create your account'})).toBeVisible();
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
});
test('authenticated navigation and command search',async({page})=>{
 await fixture(page,true);await page.goto('/');
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
 await page.keyboard.press('Control+k');
 await expect(page.getByRole('dialog',{name:'Find your way'})).toBeVisible();
 await page.getByRole('textbox',{name:'Search spaces and actions'}).fill('Appearance');
 await page.getByRole('button',{name:'Appearance Studio',exact:true}).last().click();
 await expect(page.getByRole('dialog',{name:'Appearance Studio'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('appearance changes persist on reload',async({page})=>{
 await fixture(page,true);await page.goto('/');
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'You',exact:true}).click();
 await page.getByRole('button',{name:'Appearance Studio',exact:true}).last().click();
 const dialog=page.getByRole('dialog',{name:'Appearance Studio'});
 await dialog.getByRole('button',{name:/High contrast/}).click();
 await expect(dialog.getByRole('button',{name:/High contrast/})).toHaveAttribute('aria-pressed','true');
 await dialog.getByRole('checkbox',{name:'Animations'}).uncheck();
 await expect(page.locator('.app-shell')).toHaveClass(/next-still/);
 await page.reload();
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'You',exact:true}).click();
 await page.getByRole('button',{name:'Appearance Studio',exact:true}).last().click();
 await expect(dialog.getByRole('button',{name:/High contrast/})).toHaveAttribute('aria-pressed','true');
 await expect(dialog.getByRole('checkbox',{name:'Animations'})).not.toBeChecked();
});
test('mobile navigation fits viewport',async({page},info)=>{
 test.skip(info.project.name!=='mobile','Mobile only');
 await fixture(page,true);await page.goto('/');
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'You'}).click();
 await page.getByRole('button',{name:'All settings'}).click();
 await expect(page.getByRole('dialog',{name:'Settings'})).toBeVisible();
 await page.getByPlaceholder('Find a setting').fill('Accessibility');
 await expect(page.getByText('Reduce motion',{exact:true})).toBeVisible();
});
