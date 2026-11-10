import http from 'node:http';
import {readFile} from 'node:fs/promises';
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js','/data.js':'data.js'};
http.createServer(async(req,res)=>{const file=files[new URL(req.url,'http://localhost').pathname];if(!file){res.writeHead(404);res.end('Not found');return}try{const body=await readFile(new URL('./dist/'+file,import.meta.url));res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript','X-Content-Type-Options':'nosniff'});res.end(body)}catch{res.writeHead(500);res.end('Unable to load application')}}).listen(5173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:5173'));
