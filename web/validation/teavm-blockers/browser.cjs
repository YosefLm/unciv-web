// Node hosts the files. Each generated program runs in a fresh Chrome document.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const root = path.join(__dirname, 'build');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').trim();
const results = {revisions:{}, cases:{}};
const queue = [];
for (const target of ['stock','fork']) {
    results.revisions[target] = read(target+'/revision');
    for (let i=1; i<=44; i++) {
        const n = String(i).padStart(2,'0');
        for (const id of ([12,13].includes(i) ? [n,n+'b'] : [n])) {
            const file = target+'/Case'+id;
            const [state, detail] = read(file+'.result').split(/\r?\n/);
            results.cases[id] ??= {};
            if (state === 'MISSING') {
                results.cases[id][target] = {status:'BLOCKED', detail};
            } else {
                if (!['FAIL','PASS'].includes(state)) throw Error(file);
                fs.accessSync(path.join(root,file,'case.js'));
                queue.push({id,target,file});
            }
        }
    }
}
function run(name) {
    let seen = false, done = false;
    const info = console.info;
    console.info = (...args) => {
        if (args.join(' ') === 'PASS:'+name) seen = true;
        info(...args);
    };
    function finish(error) {
        if (done) return;
        done = true;
        const detail = error ? String(error) : seen ? '' : 'Missing marker';
        fetch('/result', {method:'POST', body:JSON.stringify({
            name, browser:navigator.userAgent, status:detail?'FAIL':'PASS', detail,
            stack:error?.stack?.split('\n').slice(0,9) || []
        })}).then(() => location.replace('/'));
    }
    window.onerror = (msg,url,line,col,error) => finish(error || msg);
    window.onunhandledrejection = e => finish(e.reason || 'Unhandled rejection');
    setTimeout(() => finish('Timeout waiting for main'), 10000);
    const script = document.createElement('script');
    script.src = '/case.js';
    script.onload = () => main([], finish);
    script.onerror = () => finish('Script load error');
    document.head.append(script);
}
let chrome, timer;
const server = http.createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    const item = queue[0];
    if (!item) return res.end();
    const {id,target,file} = item;
    if (req.url === '/') {
        res.setHeader('Content-Type','text/html');
        return res.end('<!doctype html><script>('+run+')("Case'+id+'")</script>');
    }
    if (req.url === '/case.js') {
        res.setHeader('Content-Type','text/javascript');
        return fs.createReadStream(path.join(root,file,'case.js')).pipe(res);
    }
    if (req.url !== '/result' || req.method !== 'POST') return res.writeHead(404).end();
    let body = '';
    for await (const chunk of req) body += chunk;
    const {name,browser,status,detail,stack} = JSON.parse(body);
    if (name !== 'Case'+id) throw Error('Unexpected result '+name);
    results.browser = browser;
    results.cases[id][target] = {status,detail};
    fs.writeFileSync(path.join(root,file+'.browser.log'),body);
    console.log(target,id,status,detail);
    queue.shift();
    res.end();
    if (!queue.length) {
        fs.writeFileSync(path.join(root,'browser.json'),JSON.stringify(results,null,2)+'\n');
        console.log(browser);
        clearTimeout(timer);
        chrome.kill();
        server.close();
    }
});
server.listen(0,'127.0.0.1', () => {
    const profile = fs.mkdtempSync(path.join(root,'chrome-'));
    chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
        ['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
         '--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/'],{stdio:'ignore'});
    timer = setTimeout(() => {chrome.kill(); throw Error('Browser stalled');},180000);
    chrome.on('exit', () => {if (queue.length) throw Error('Chrome exited early');});
});
