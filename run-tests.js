 'use strict';
const fs=require('node:fs');const cp=require('node:child_process');const path=require('node:path');
for(const name of fs.readdirSync(__dirname).filter(n=>/^test.*\.js$/.test(n)).sort()) {
    const result=cp.spawnSync(process.execPath,[path.join(__dirname,name)],{cwd:__dirname,stdio:'inherit'});
    if(result.status!==0) process.exit(result.status||1);
}
console.log('All Node regression suites passed.');
