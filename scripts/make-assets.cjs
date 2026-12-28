const fs=require('fs'),sharp=require((process.env.TOOLS_DIR||'/opt/npm-tools/node_modules')+'/sharp');
const P=require('path').join(__dirname,'..','public')+'/';
// runs of cells -> path
function path(on,W,H,ox=0,oy=0,s=1){let d='';for(let y=0;y<H;y++){let x=0;while(x<W){if(!on(x,y)){x++;continue}let r=x;while(r<W&&on(r,y))r++;d+=`M${ox+x*s} ${oy+y*s}h${(r-x)*s}v${s}h-${(r-x)*s}z`;x=r}}return d}
const svg=(W,H,d)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges"><path d="${d}"/></svg>\n`;
// Stepped diamond with four inner hooks; tile repeats vertically
const dia=(x,y)=>{const a=Math.abs(x-8),b=Math.abs(y-8),d=a+b;
 return d<=1||d===4||(d===3&&a===b-99)||d===7&&a!==0&&b!==0||(a>=3&&b===a-0&&a<=4&&false)||d===8&&(a>=7||b>=7)||(a===8||b===8)&&d<=10&&d>8||d>=13||(a===6&&b===5)||(a===5&&b===6)};
fs.writeFileSync(P+'patterns/diamond.svg',svg(17,16,path(dia,17,16)));
// Row of stepped teeth with a floating stitch
const hem=(x,y)=>{const a=Math.abs(x-4);return y<4?a<=y&&!(a===0&&y===3):y===5?a===4||a===0:y===6?a>=3&&false:false};
fs.writeFileSync(P+'patterns/hem.svg',svg(8,6,path(hem,8,6)));
function icon(size,cell){const n=17,o=(512-n*cell)/2;
 const A=(x,y)=>[Math.abs(x-8),Math.abs(y-8)];
 const red=(x,y)=>{const[a,b]=A(x,y);return a+b<=6};
 const gold=(x,y)=>{const[a,b]=A(x,y),d=a+b;return d===7||d===8&&(a===8||b===8)||d===3||d===0||(a===5&&b===5)||(a===6&&b===5)||(a===5&&b===6)||(a===7&&b===6)||(a===6&&b===7)};
 const full=(f,c)=>`<path fill="${c}" d="${path(f,n,n,o,o,cell)}"/>`;
 return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#24266b" d="M0 0h512v512H0z"/>${full(red,'#b3203a')}${full(gold,'#efbf52')}</svg>`)).resize(size,size).png({compressionLevel:9})}
(async()=>{for(const[f,s,c]of[['icon-192',192,26],['icon-512',512,26],['icon-maskable-512',512,20],['apple-touch-icon',180,24]])await icon(s,c).toFile(P+`icons/${f}.png`);
 const t=fs.readFileSync(P+'patterns/diamond.svg','utf8').match(/ d="([^"]+)"/)[1],h=fs.readFileSync(P+'patterns/hem.svg','utf8').match(/ d="([^"]+)"/)[1];
 let s='';for(let i=0;i<4;i++)s+=`<path transform="translate(0 ${i*16})" d="${t}"/>`;for(let i=0;i<8;i++)s+=`<path transform="translate(${20+i*8} 0)" d="${h}"/>`;
 await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 64" width="900" height="640"><path fill="#a81c32" d="M0 0h90v64H0z"/><g fill="#efbf52">${s}</g></svg>`)).composite([{input:await sharp(P+'icons/icon-512.png').resize(400).toBuffer(),left:400,top:150}]).png().toFile('/tmp/pasa-lao-assets-preview.png')})();
