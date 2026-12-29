// Local-only production-bundle smoke-test server; never used for deployment.
const http=require('http'),fs=require('fs'),path=require('path')
const root=path.resolve(__dirname,'../../build')
const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'}
http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 let file=path.resolve(root,'.'+name)
 if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end()}
 if(!fs.existsSync(file)||!fs.statSync(file).isFile())file=name.startsWith('/static/')?null:path.join(root,'index.html')
 if(!file){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
}).listen(8019,'127.0.0.1',()=>console.log('Production build smoke server: http://127.0.0.1:8019/dps/wsj'))
