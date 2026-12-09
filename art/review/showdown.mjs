// Run under the project's CPU lock. Pass an output directory and optionally --stub.
// PLAYWRIGHT_REQUIRE may point to the existing Playwright CLI package.json.
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer as netServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import { ChefShowdownSim } from '../../shared/simulation.js';
import { buildKitchenLayout } from '../../shared/kitchens.js';

const repo=fileURLToPath(new URL('../../',import.meta.url)), folder=process.argv[2] && resolve(process.argv[2]);
if(!folder)throw Error('Usage: node art/review/showdown.mjs <output-folder> [--stub]');
const {chromium}=createRequire(process.env.PLAYWRIGHT_REQUIRE || import.meta.url)('playwright');
const stub=process.argv.includes('--stub');
const cases=[
  ['sd_happy','sa_happy_pro',['gen_soda','gen_milkshake','gen_rootbeer','counter'],['gen_coffee','gen_drink','gen_aguafresca','hotplate']],
  ['sd_waffle','sa_waffle_pro',['waffle_iron','topping_station','waffle_iron','syrup_station'],['choc_heater','counter','choc_heater','marshmallow_station']],
  ['sd_sushi','sa_sushi_normal',['rice_cooker','salmon_board','omelette_board','rice_cooker'],['nori_board','tea_pot','hotplate','counter']],
  ['sd_burger','sa_burger_pro',['bun_station','grill','patty_source','grill'],['fryer','soda_dispenser','fryer','salad_transform']],
];
const players=[{id:'one',name:'River',hat:'toque',apronColor:'#ab6352'},{id:'two',name:'Kit',hat:'headband',apronColor:'#43736c'}];
const port=await new Promise((ok,no)=>{const server=netServer().once('error',no).listen(0,'127.0.0.1',()=>{
  const selected=server.address().port;server.close(()=>ok(selected));});});
const vite=await createServer({root:join(repo,'client'),envDir:false,configFile:false,logLevel:'error',cacheDir:join(folder,'.vite'),
  resolve:{alias:{'@shared':join(repo,'shared')}},server:{host:'127.0.0.1',port,strictPort:true,hmr:false,fs:{allow:[repo]}}});
let browser,failed=0;
try {
  await vite.listen();
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await mkdir(folder,{recursive:true});
  for(const [key,id,left,right] of cases){
    const sim=new ChefShowdownSim(stub?{mode:'coop_rush',levelId:1,seed:25,players}:{mode:'showdown_classic',stageId:id,seed:25,players});
    for(let i=0;i<900 && !Object.values(sim.teams).some(t=>t.customers?.length>=2);i++)sim.step(.05);
    const state=sim.getSnapshot();
    if(stub){
      const {stations,width,height}=buildKitchenLayout('burger_diner',false,{compactService:true,rails:{left,right,front:['hotplate','counter','trash']}});
      // Deliberately leave the unrelated diner restaurant/level on the state.
      Object.assign(state,{stageId:id,mapKey:key,width,height,stations});
    }
    if(state.mapKey!==key)throw Error('Unexpected map key: '+state.mapKey);
    for(const [width,height] of stub?[[994,559]]:[[994,559],[603,339],[373,839]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error'&&!/vite|socket/i.test(m.text()))errors.push(m.text());});
      await page.route('**/kitchen-review.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"><canvas id="game-canvas"></canvas><div id="world-overlay"></div><div id="cheer-layer"></div><div id="hud-root"></div></div>'}));
      await page.goto(`http://127.0.0.1:${port}/kitchen-review.html`);
      const info=await page.evaluate(async state=>{
        await import('/src/styles/main.css');
        const {SceneManager}=await import('/src/renderer/SceneManager.js'), {HudUI}=await import('/src/ui/HudUI.js');
        const {preloadPilotModels,cloneKitModel}=await import('/src/renderer/PilotModels.js');
        await preloadPilotModels();if(!cloneKitModel('waffle_iron'))throw Error('Missing showroom GLB');
        const scene=new SceneManager(document.querySelector('canvas'));
        // Exercise lobby → match on the same WebGL context, including the old
        // lobby signature. A null key is a deliberate campaign routing request.
        const layout={width:state.width,height:state.height,stations:state.stations};
        scene.setPreviewRestaurant('burger_diner',layout,[],null,null,null);
        if(scene.currentLayoutKey.startsWith('sd_'))throw Error('Null map key inferred a stage');
        scene.setPreviewRestaurant('burger_diner',layout,[]);
        if(!scene.currentLayoutKey.startsWith(state.mapKey+':'))throw Error('Wrong lobby room');
        scene.syncState(state,'one');for(let i=0;i<4;i++)scene.render(.08);
        const hud=new HudUI(document.querySelector('#hud-root'),document.querySelector('#world-overlay'),document.querySelector('#cheer-layer'));
        hud.show();hud.renderHud(state,'one',{sfxEnabled:true,musicEnabled:true});hud.updateWorldOverlay(state,'one',scene,.033);
        await document.fonts.ready;scene.render(.033);hud.updateWorldOverlay(state,'one',scene,.033);
        return {stations:state.stations.filter(s=>s.type!=='counter').map(s=>({type:s.type,p:scene.project(s.x+.5,1.26,s.y+.5)})),
          buyers:scene.customerObjs.size,chefs:scene.chefObjs.size,calls:scene.renderer.info.render.calls,triangles:scene.renderer.info.render.triangles};
      },state);
      const name=`${stub?'stub-':''}${key}-${width}x${height}`;
      await page.screenshot({path:join(folder,name+'.png'),animations:'disabled'});
      if(!stub && width===994){
        const crops=join(folder,'stations-1x',key);await mkdir(crops,{recursive:true});
        for(const s of info.stations.filter((s,i,all)=>all.findIndex(t=>t.type===s.type)===i)){
          const x=Math.max(0,Math.min(width-84,Math.round(s.p.x-42))),y=Math.max(0,Math.min(height-84,Math.round(s.p.y-41)));
          await page.screenshot({path:join(crops,s.type+'.png'),clip:{x,y,width:84,height:84}});
        }
      }
      await writeFile(join(folder,name+'.json'),JSON.stringify({id,mapKey:key,width,height,...info,errors},null,2));
      console.log(name,info.buyers,'buyers;',info.calls,'draws;',errors);
      if(errors.length||!info.buyers)failed++;
      await page.close();
    }
  }
} finally {await browser?.close();await vite.close();}
if(failed)process.exitCode=1;
