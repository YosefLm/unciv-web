// Original: web/BUILDING.md
import {museTools} from './warm'
import {museDocs} from './prefix'
import {models,out,save,digest} from './worker'
import {join} from 'node:path'
import {request} from 'node:http'
const split=process.argv.includes('--focused')
const results:any[]=[]
const small=process.argv.includes('--small')
for(const mode of small?['small']:split?['focused','focused-repeat']:['cold','repeat','small']){
 const prefix=mode==='small'?museDocs('small'):museDocs(split?'focused':'full')
 const body=JSON.stringify({model:models[0],tools:museTools(),stream:true,stream_options:{include_usage:true},max_tokens:32,messages:[{role:'system',content:prefix+'\n\nYou are testing response speed. Do not call tools.'},{role:'user',content:'Count from 1 to 100, one number per line. Trial '+mode}]})
 const start=Date.now()
 console.log(mode,body.length,new Date().toISOString())
 const res=await new Promise<import('node:http').IncomingMessage>((ok,fail)=>{
 const req=request('http://10.1.0.9:4000/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer local','Content-Length':Buffer.byteLength(body)}},ok)
 req.setTimeout(600000,()=>req.destroy(Error('timeout')))
 req.on('error',fail);req.end(body)
 })
 console.log('HTTP',res.statusCode,Date.now()-start)
 if(res.statusCode!==200){console.error('HTTP',res.statusCode);process.exit(1)}
 let buf='',first=0,last=0,usage:any
 res.setEncoding('utf8')
 for await(const chunk of res){
 buf+=chunk
 const lines=buf.split('\n');buf=lines.pop()!
 for(const line of lines){
 if(!line.startsWith('data:')||!line.slice(5).trim().startsWith('{'))continue
 const j=JSON.parse(line.slice(5)),delta=j.choices?.[0]?.delta
 if(delta?.content||delta?.reasoning_content||delta?.reasoning){last=Date.now();first||=last}
 if(j.usage)usage=j.usage
 }
 }
 if(!usage?.prompt_tokens||!first)throw Error("Incomplete benchmark stream")
 const row={mode,hash:digest(prefix),ms:Date.now()-start,firstMs:first?first-start:null,decodeMs:last-first,input:usage?.prompt_tokens,cached:usage?.prompt_tokens_details?.cached_tokens,output:usage?.completion_tokens}
 results.push(row);console.log(row);save(join(out,small?'muse-small-bench.json':split?'muse-focused-bench.json':'muse-doc-bench.json'),results)
}
