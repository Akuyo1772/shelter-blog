// Regression test the packaged, offline page. Use browser input on the 3D
// targets, so an invisible plane stealing a click also fails the test.
const assert = require('node:assert/strict')
const headless = require('./headless.cjs')

headless(async ({call,load,evaluate})=>{
  await load('index.html','gate')
  const click = s=>evaluate(`document.querySelector('${s}').click()`)
  const close = ()=>click('#close')
  const article = async index=>{
    assert.ok(await evaluate(`document.querySelector('dialog').open &&
      document.querySelector('section h2').textContent === articles[${index}].title &&
      document.querySelector('article').innerHTML === new DOMParser()
        .parseFromString(articles[${index}].html,'text/html').body.innerHTML`), 'article '+index)
  }
  const catalogue = async ()=>{
    assert.ok(await evaluate(`document.querySelector('dialog').open &&
      document.querySelectorAll('.item').length === articles.length &&
      articles.length > 0`), 'catalogue')
    await close()
  }
  const pick = async (x,y)=>{
    for(const type of ['mouseMoved','mousePressed','mouseReleased']) {
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    }
  }
  await click('#direct')
  await catalogue()
  await click('#direct')
  await evaluate(`{const el=document.querySelector('input'); el.value='光影';el.dispatchEvent(new Event('input'))}`)
  assert.equal(await evaluate('document.querySelectorAll(".item").length'),1)
  await click('.item')
  await article(0)
  await click('section > button')
  await evaluate(`{const el=document.querySelector('input'); el.value='';el.dispatchEvent(new Event('input'))}`)
  await catalogue()
  await click('#visit')
  await evaluate('new Promise(done=>setTimeout(done,650))')
  assert.ok(await evaluate('document.querySelector("#gate").hidden'))
  const names=['门口','绕帘','探病椅','书桌','书架','窗边']
  const titles = await evaluate('articles.map(a=>a.title)')
  console.log('Gate, catalogue, search and article body OK')
  for(const warm of [false,true]) {
    if(warm) await click('#lamp')
    assert.equal(await evaluate('document.body.classList.contains("warm")'),warm)
    for(let i=0;i<names.length;i++) {
      await click('nav button:nth-child('+(i+1)+')')
      const view=await evaluate(`[location.hash,document.querySelector('nav .active').textContent,
        document.querySelector('h1').textContent,document.querySelector('canvas').getContext('webgl2').getError()]`)
      assert.deepEqual(view,['#'+(i+1),names[i],'0'+(i+1)+'　'+names[i],0])
      if(i===0) {
        for(const state of ['1','0']) {
          await click('#cloth')
          assert.equal(await evaluate('document.querySelector("#cloth").dataset.open'),state)
        }
      }
      if(i===2) {
        await pick(698,275)
        assert.ok(await evaluate('document.querySelector("#talk").open && !document.querySelector("dialog").open'))
        await click("#bye")
        await pick(697,505)
        await catalogue()
        await click('#read')
        await catalogue()
      }
      if(i===3||i===4) {
        const entries=i===3 ? [[383,453],[585,417],[752,458]] : [[406,461],[586,457],[772,467]]
        for(const [j,[x,y]] of entries.entries()) {
          await pick(x,y)
          assert.equal(await evaluate('document.querySelector("#tip").textContent'),titles[j])
          await article(j)
          await close()
        }
      }
    }
    console.log(warm?'Warm':'Cool',names.join(' / '),'OK · reader book, 3 manuscripts, 3 spines and reading button OK')
  }
  assert.equal(await evaluate('localStorage.getItem("ward.visited")'),'1')
  await click('#exit')
  await click('#direct')
  await catalogue()
  console.log('Return to gate and direct reading OK')
}).catch(e=>{console.error(e);process.exitCode=1})
