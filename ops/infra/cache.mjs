// Final step in a disposable, routed staging tree.
import {readFileSync as read,writeFileSync as write,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const file=name=>join(process.argv[2],name);
const html=read(file('index.html'),'utf8'),headers=read(file('_headers'),'utf8');
if(!read(file('app.js'),'utf8').includes('/api/guest')||html.split('href="style.css?v=pilot-7"').length!==2||headers.split('  Cache-Control: no-store\n').length!==2)throw Error('Stage drift');
const name='style-'+createHash('sha256').update(read(file('style.css'))).digest('hex')+'.css';
renameSync(file('style.css'),file(name));
write(file('index.html'),html.replace('href="style.css?v=pilot-7"','href="'+name+'"'));
write(file('_headers'),headers.replace('  Cache-Control: no-store\n','')+['/','/index','/index.html','/app.js','/product-core.js','/multi-industry-preview.js'].map(x=>x+'\n  Cache-Control: private, no-store\n').join('')+'/'+name+'\n  Cache-Control: public, max-age=31536000, immutable\n');
