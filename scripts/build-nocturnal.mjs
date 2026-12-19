import { readFile, writeFile, rename, access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const dist='dist-nocturnal';
await access(join(dist,'nocturnal-guest.html'));
await rename(join(dist,'nocturnal-guest.html'),join(dist,'index.html'));
const html=await readFile(join(dist,'index.html'),'utf8');
for(const word of ['نازنین','دانیال','آروین','فائقه','/NAZI/']) if(html.includes(word)) throw new Error(`Birthday page contains unrelated copy: ${word}`);
for(const file of ['models/reference-character.glb','models/luna.glb','models/fatemeh.glb','models/mahshid-steampunk.glb','memories/fatemeh.jpg','memories/mahshid.jpg','memories/friends-sunflowers.jpg','memories/friends-mirror.jpg','memories/friends-plaid-selfie.jpg','memories/friends-white-sweater.jpg','memories/friends-art.jpg','memories/friends-clay.jpg','memories/friends-cowboy.jpg','memories/friends-eyes.jpg','memories/friends-gilt.jpg','memories/friends-glasses.jpg','memories/friends-pixel.jpg','memories/friends-roses.jpg','memories/friends-shoes.jpg','memories/friends-swing.jpg','memories/reza.png','memories/tabdeal-logo.png','cats/cat-cream.svg','cats/cat-moon.svg']) await access(join(dist,file));
console.log('Birthday edition ready: dist-nocturnal/index.html');
