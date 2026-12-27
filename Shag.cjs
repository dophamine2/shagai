const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const host='127.0.0.1',origin='http://127.0.0.1:48219'
function relay(send=fetch){
return http.createServer(async(req,res)=>{
const end=(code,value)=>{res.writeHead(code,{'Cache-Control':'no-store','Content-Type':'application/json'});res.end(JSON.stringify(value))}
if(req.headers.host!==host+':48221'||req.headers.origin!==origin||req.url!='/ask')return end(403,{})
res.setHeader('Access-Control-Allow-Origin',origin)
res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization')
res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
if(req.method==='OPTIONS')return end(200,{})
if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!/^Bearer [!-~]{5,512}$/.test(req.headers.authorization||''))return end(401,{})
try{
let data='';req.setEncoding('utf8')
for await(let chunk of req){data+=chunk;if(data.length>22000)return end(413,{})}
let {model,messages,max_tokens}=JSON.parse(data)
if(!/^[a-zA-Z0-9._:/-]{1,120}$/.test(model)||!Array.isArray(messages)||messages.length>12||!messages.every(m=>['system','assistant','user'].includes(m.role)&&typeof m.content==='string'))return end(400,{})
let c=new AbortController();res.once('close',()=>c.abort())
let r=await send('https://polza.ai/api/v1/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:req.headers.authorization,'Content-Type':'application/json'},body:JSON.stringify({model,messages,max_tokens:Math.min(Number(max_tokens)||1200,2400)}),signal:AbortSignal.any([c.signal,AbortSignal.timeout(60000)])})
if(!r.ok)return end(r.status,{})
let answer=(await r.json()).choices?.[0]?.message?.content
if(typeof answer!=='string')return end(502,{})
end(200,{choices:[{message:{content:answer}}]})
}catch{end(504,{})}
})
}
module.exports=relay
if(require.main===module){
const start=(server,port)=>server.on('error',e=>{if(e.code!=='EADDRINUSE')console.error(e.code)}).listen(port,host,()=>console.log('Shag',port))
start(relay(),48221)
start(http.createServer((req,res)=>{if(req.headers.host!==host+':48219'){res.writeHead(403);return res.end()}res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.end(fs.readFileSync(path.join(__dirname,'Shag.html')))}),48219)
}
