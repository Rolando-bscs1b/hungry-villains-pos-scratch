// Local development/preview server. Binds only to the user's laptop.
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist-web');
const port = Number(process.env.PORT || 8082);
const address = `http://127.0.0.1:${port}`;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
if (!existsSync(path.join(root,'index.html'))) { console.error('Build not found. Run npm run build:web first.'); process.exit(1); }
const server=http.createServer((req,res)=>{
  const headers={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://lrvuvsublqvfxazeoyjo.supabase.co wss://lrvuvsublqvfxazeoyjo.supabase.co; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"};
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,headers);res.end();return;}
  let file;
  try { const pathname=decodeURIComponent(new URL(req.url,address).pathname);file=path.resolve(root,'.'+pathname);const relative=path.relative(root,file);if(relative.startsWith('..')||path.isAbsolute(relative)){res.writeHead(403,headers);res.end();return;} } catch {res.writeHead(400,headers);res.end();return;}
  if(!existsSync(file)||!statSync(file).isFile()) {if(path.extname(file)&&!req.headers.accept?.includes('text/html')){res.writeHead(404,headers);res.end();return;}file=path.join(root,'index.html');}
  res.writeHead(200,{...headers,'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':file.endsWith('sw.js')||file.endsWith('.html')?'no-cache':'public, max-age=300'});
  if(req.method==='HEAD'){res.end();return;}createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
server.on('error',err=>{console.error(`Unable to start POS: ${err.message}`);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{
  console.log(`Hungry Villains POS: ${address}\nKeep this window open while using the system. Press Ctrl+C to stop.`);
  if(process.argv.includes('--open')&&process.platform==='win32')spawn('cmd.exe',['/c','start','',address],{stdio:'ignore',windowsHide:true});
});
