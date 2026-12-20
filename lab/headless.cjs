// Open the local preview with an isolated Chromium profile. The DevTools
// connection uses pipes only, so no debugging port or running browser is needed.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {spawn} = require('node:child_process')
const {setTimeout:wait} = require('node:timers/promises')

async function headless(run) {
  const binary = [
    process.env.CHROMIUM,
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium', '/usr/bin/google-chrome'
  ].find(p => p && fs.existsSync(p))
  if (!binary) throw Error('Set CHROMIUM to the path of a Chromium browser.')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ward-check-'))
  const proc = spawn(binary, [
    '--headless=new', '--remote-debugging-pipe', '--no-first-run',
    '--disable-component-update', '--disable-background-networking',
    '--enable-unsafe-swiftshader', '--user-data-dir='+path.join(dir, 'profile')
  ], {stdio:['ignore','ignore','pipe','pipe','pipe']})
  const pending = new Map(), errors = []
  let log = '', input = '', sequence = 0
  proc.stderr.setEncoding('utf8').on('data', data => { log = (log+data).slice(-1800) })
  const closed = new Promise(done => proc.on('close', (code, signal) => {
    for (const p of pending.values()) p.reject(Error('Browser closed '+(code ?? signal)+' '+log))
    done()
  }))
  proc.stdio[4].setEncoding('utf8').on('data', data => {
    const messages = (input+data).split('\0')
    input = messages.pop()
    for (const msg of messages) {
      const {id, result, error, method, params} = JSON.parse(msg)
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map(a=>a.description ?? a.value).join(' '))
      if (!pending.has(id)) continue
      const p = pending.get(id)
      pending.delete(id)
      if (error) p.reject(Error(error.message))
      else p.resolve(result)
    }
  })
  function send(method, params={}, sessionId) {
    const id = ++sequence
    return new Promise((resolve,reject)=>{
      pending.set(id,{resolve,reject})
      proc.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')
    })
  }
  const timeout = setTimeout(()=>proc.kill(), 240000)
  try {
    const {targetId} = await send('Target.createTarget',{url:'about:blank'})
    const {sessionId} = await send('Target.attachToTarget',{targetId,flatten:true})
    const call = (method,params) => send(method,params,sessionId)
    await call('Runtime.enable')
    await call('Page.enable')
    async function evaluate(expression) {
      const {result, exceptionDetails} = await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      if (errors.length) throw Error(errors.join('\n'))
      return result.value
    }
    async function load(file, hash='3', width=1100, height=680, deviceScaleFactor=1) {
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
      await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
      const url = pathToFileURL(path.resolve(file)).href+'#'+hash
      // The real app deliberately suspends setup for a hidden document.
      await call('Page.bringToFront')
      await call('Page.navigate',{url})
      for(let i=0;i<300;i++) {
        await wait(100)
        if(await evaluate('document.querySelectorAll("nav button").length===6')) return
      }
      const state=await evaluate(`({
        visibility:document.visibilityState,ready:document.readyState,hash:location.hash,
        gate:document.querySelector('#gate')?.className,buttons:document.querySelectorAll('nav button').length,
        error:document.querySelector('#error')?.textContent
      })`)
      throw Error('The ward did not load. '+JSON.stringify(state))
    }
    await run({dir,call,evaluate,load})
    if(errors.length) throw Error(errors.join('\n'))
  } finally {
    if(proc.exitCode==null && !proc.signalCode) {
      await send('Browser.close').catch(()=>{})
    }
    await closed
    clearTimeout(timeout)
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})
  }
}
module.exports = headless
