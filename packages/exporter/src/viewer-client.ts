// Client script for the offline control center. It is hashed into the page CSP and must never use
// innerHTML, eval, template literals with untrusted data, or inline style attributes. All captured
// text is written with textContent; URLs, local paths and colors are validated before use.
export const viewerScript = String.raw`(function(){
'use strict';
var D=JSON.parse(document.getElementById('data').textContent);
var P=D.profile,R=D.report,F=D.findings,RES=D.resources;
var view=document.getElementById('view'),detail=document.getElementById('detail'),toast=document.getElementById('toast');
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined&&text!==null)e.textContent=String(text);return e}
function add(parent){for(var i=1;i<arguments.length;i++){var c=arguments[i];if(c)parent.appendChild(typeof c==='string'?document.createTextNode(c):c)}return parent}
function safeHref(u){return /^(https?:|mailto:|tel:)/i.test(String(u))?String(u):''}
function safeLocal(p){return /^media\/(images|fonts)\/[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(String(p))?String(p):''}
function safeColor(c){return /^(rgba?\([0-9., %\/]+\)|#[0-9a-fA-F]{3,8})$/.test(String(c))?String(c):''}
function link(text,href,cls){var h=safeHref(href);if(!h)return el('span',cls,text);var a=el('a',cls,text);a.setAttribute('href',h);a.setAttribute('rel','noopener noreferrer');a.setAttribute('target','_blank');return a}
function fmtBytes(n){return n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB'}
function plural(n,w){return n+' '+w+(n===1?'':'s')}
function showToast(m){toast.textContent=m;toast.hidden=false;clearTimeout(showToast.t);showToast.t=setTimeout(function(){toast.hidden=true},1800)}
function copyText(text,label){
  function done(){showToast((label||'Text')+' copied')}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,fallback)}else fallback();
  function fallback(){var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.className='mono';document.body.appendChild(t);t.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();if(ok)done();else showToast('Copy is not available in this browser context')}
}
function btn(text,fn,cls){var b=el('button',cls||'',text);b.type='button';b.addEventListener('click',fn);return b}
function stat(n,l,tab){var b=el('button','card stat');b.type='button';add(b,el('div','n',n),el('div','l',l));b.addEventListener('click',function(){location.hash=tab});return b}
function section(title,note){var d=el('div');add(d,el('h2','',title));if(note)add(d,el('p','small tight',note));return d}
function empty(t){return el('div','empty',t)}
function copyFindings(){return F.filter(function(f){return f.kind==='copy'})}

var STATUS={success:['Capture finished within its limits','This does not mean the whole website was covered. See the Coverage tab for exactly what was and was not captured.'],partial:['Partial capture','Some requested items could not be collected (blocked, too large, or unsupported). Everything shown here is real, but incomplete. See Coverage.'],failed:['Capture failed','No reliable inventory could be produced. See Coverage for the reason.']};
function banner(){var s=P.site.status,t=STATUS[s]||STATUS.partial;var b=el('div','banner '+s);add(b,el('span','dot'));var d=el('div');add(d,el('b','',t[0]),el('div','small',t[1]));add(b,d);return b}

var tabs=[['design','Design'],['content','Content'],['media','Media'],['links','Structure'],['coverage','Coverage'],['explore','Raw data']];
var renderers={};
var DS=P.design;
function hsl(c){return 'hsl('+c.hsl[0]+', '+Math.round(c.hsl[1]*100)+'%, '+Math.round(c.hsl[2]*100)+'%)'}
function rgbs(c){return 'rgb('+c.rgb.join(', ')+')'}
var colorFmt='hex';
function colorText(c){return colorFmt==='hex'?c.hex.toUpperCase():colorFmt==='rgb'?rgbs(c):hsl(c)}
function pct(x){var v=x*100;return v>0&&v<1?'<1%':Math.round(v)+'%'}
function inkFor(hex){var r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);return (0.299*r+0.587*g+0.114*b)>150?'#111111':'#ffffff'}
function paint(node,prop,value){var c=safeColor(value);if(c)node.style[prop]=c;return node}
function roleOf(role){return DS.palette.filter(function(c){return c.roles.indexOf(role)>=0})[0]}
function safeRadius(v){return /^[0-9.]+(px|%|rem|em)( [0-9.]+(px|%|rem|em)){0,3}$/.test(String(v))?String(v):''}
function safeShadow(v){v=String(v);return v.length<=300&&/^[\w\s.,()%#\/-]+$/.test(v)&&!/url|expression/i.test(v)?v:''}
function pxOf(v){var m=/^([0-9.]+)(px|rem|em)$/.exec(String(v));return m?parseFloat(m[1])*(m[2]==='px'?1:16):0}

/* Fonts the page actually loaded are shown in themselves. Only stored files under media/fonts are referenced, through aliases we choose. */
var FF={};
(function(){
  var rank={woff2:0,woff:1,ttf:2,otf:3},names={woff2:'woff2',woff:'woff',ttf:'truetype',otf:'opentype'},chosen={},n=0;
  function weightOf(w){w=String(w).toLowerCase();if(w==='normal')return '400';if(w==='bold')return '700';return /^\d{3}( \d{3})?$/.test(w)?w:'400'}
  DS.fontFaces.forEach(function(f){var p=safeLocal(f.localPath);if(!p||rank[f.format]===undefined)return;var w=weightOf(f.weight),st=/italic|oblique/i.test(f.style)?'italic':'normal',k=f.family.toLowerCase()+'|'+w+'|'+st;if(!chosen[k]||rank[f.format]<rank[chosen[k].f.format])chosen[k]={f:f,p:p,w:w,st:st}});
  var sheet=document.styleSheets[0];
  Object.keys(chosen).forEach(function(k){var c=chosen[k],fam=c.f.family.toLowerCase();if(!FF[fam])FF[fam]='wie-f'+(++n);
    try{sheet.insertRule('@font-face{font-family:"'+FF[fam]+'";src:url("'+c.p+'") format("'+names[c.f.format]+'");font-weight:'+c.w+';font-style:'+c.st+';font-display:swap}',sheet.cssRules.length)}catch(e){}});
})();
function fontStack(family){var a=FF[String(family).toLowerCase()];return a?'"'+a+'", system-ui, sans-serif':'system-ui, sans-serif'}

function css(){return D.tokens&&D.tokens.css?D.tokens.css:''}
function tailwind(){
  var c={},seen={};DS.palette.forEach(function(x,i){var b=x.roles[0]||'color'+(i+1);seen[b]=(seen[b]||0)+1;c[seen[b]>1?b+'-'+seen[b]:b]=x.hex});
  var fam=[];DS.typeScale.forEach(function(t){if(fam.indexOf(t.family)<0)fam.push(t.family)});
  var r={};DS.shape.radii.forEach(function(x,i){r['r'+(i+1)]=x.value});
  return 'module.exports = {\n  theme: {\n    extend: {\n      colors: '+JSON.stringify(c,null,8).replace(/\n}/,'\n      }')+',\n      fontFamily: {'+fam.slice(0,3).map(function(f,i){return '\n        '+(i===0?'primary':'font'+(i+1))+': ['+JSON.stringify(f)+', "system-ui", "sans-serif"]'}).join(',')+'\n      },\n      borderRadius: '+JSON.stringify(r)+'\n    }\n  }\n}\n';
}
var AI_PROMPT='You are given site-profile.json (and design-tokens.json): an observed capture of '+P.site.host+' taken '+P.site.capturedAt+'. Treat items with basis:"inferred" as hypotheses, read coverage first, and do not assume anything not in the file. Use it only as research/reference; do not reuse the site\'s copy, logos, fonts or images. My task: ';

function jump(root){
  var bar=el('div','jump');
  [['dna','Overview'],['color','Color'],['type','Type'],['shape','Shape'],['tokens','Tokens'],['marks','Marks & imagery'],['voice','Voice']].forEach(function(j){bar.appendChild(btn(j[1],function(){var t=root.querySelector('[data-sec="'+j[0]+'"]');if(t)t.scrollIntoView({behavior:'smooth',block:'start'})}))});
  return bar;
}
function sec(id,no,title,note){var s=el('section','sec');s.setAttribute('data-sec',id);var l=el('div','sec-l');add(l,el('div','sec-no',no),el('h2','sec-t',title),note?el('p','sec-n',note):null);var r=el('div','sec-r');add(s,l,r);s.body=r;return s}

function dnaRow(label,node){var r=el('div','dna-r');add(r,el('div','dna-k',label),node);return r}
function chipSwatch(hex,label){var w=el('div','dna-v');var i=el('i','sw');paint(i,'backgroundColor',hex);add(w,i,el('span','mono',label||hex.toUpperCase()));return w}

function renderDna(root){
  var s=sec('dna','00','Design at a glance','What the page looked like when it was captured, and the few decisions that define it.');
  var hero=el('div','hero');
  var shot=P.media.filter(function(m){return m.kind==='screenshot'})[0],fig=el('figure','shotbox');
  if(shot&&safeLocal(shot.localPath)){var im=el('img','shot');im.setAttribute('src',shot.localPath);im.setAttribute('alt','Viewport screenshot of '+P.site.host);fig.appendChild(im);add(fig,el('figcaption','small',(P.site.viewport||'desktop')+' viewport at capture'))}
  else{var ph=el('div','shot-ph');var cv=roleOf('canvas');if(cv)paint(ph,'backgroundColor',cv.hex);ph.appendChild(el('span','small','No screenshot was requested for this capture (use --screenshot).'));fig.appendChild(ph)}
  var card=el('div','dna');
  var cv=roleOf('canvas'),tx=roleOf('text'),ac=roleOf('accent');
  add(card,el('div','eyebrow','Design DNA · inferred'));
  add(card,dnaRow('Canvas',cv?chipSwatch(cv.hex):el('div','dna-v small','not found')));
  add(card,dnaRow('Text',tx?chipSwatch(tx.hex):el('div','dna-v small','not found')));
  add(card,dnaRow('Accent',ac?chipSwatch(ac.hex):el('div','dna-v small','none: monochrome')));
  var tp=DS.typeScale[0],fam=el('div','dna-v');
  if(tp){var ff=el('span','dna-font',tp.family);ff.style.fontFamily=fontStack(tp.family);add(fam,ff,el('span','small',FF[tp.family.toLowerCase()]?' file captured':' fallback shown'))}else fam.textContent='not found';
  add(card,dnaRow('Typeface',fam));
  var sizes=DS.typeScale.map(function(t){return parseFloat(t.fontSize)}).filter(Boolean);
  add(card,dnaRow('Type range',el('div','dna-v',sizes.length?Math.round(Math.min.apply(null,sizes))+' – '+Math.round(Math.max.apply(null,sizes))+' px':'n/a')));
  var rr=DS.shape.radii.filter(function(r){return safeRadius(r.value)})[0];
  add(card,dnaRow('Shape',el('div','dna-v',(rr?'Radius '+rr.value:'Sharp corners')+(DS.shape.shadows.length?' · '+plural(DS.shape.shadows.length,'shadow'):' · flat'))));
  var ok=DS.contrast.filter(function(c){return c.aa}).length;
  add(card,dnaRow('Contrast',el('div','dna-v',DS.contrast.length?ok+' of '+DS.contrast.length+' observed pairs pass AA':'n/a')));
  add(card,dnaRow('Own tokens',el('div','dna-v',plural(DS.tokens.filter(function(t){return t.tokenType==='custom-property'}).length,'CSS variable')+' · '+plural(DS.tokens.filter(function(t){return t.tokenType==='breakpoint'}).length,'breakpoint'))));
  add(hero,fig,card);s.body.appendChild(hero);return s;
}

function swatchCard(c){
  var b=el('button','sw-card');b.type='button';var top=el('div','sw-top');paint(top,'backgroundColor',c.hex);paint(top,'color',inkFor(c.hex));
  if(c.roles.length){var rl=el('div','sw-roles');c.roles.forEach(function(r){rl.appendChild(el('span','chip',r))});top.appendChild(rl)}
  top.appendChild(el('div','sw-hex mono',c.hex.toUpperCase()));
  var info=el('div','sw-info');add(info,el('div','small mono',rgbs(c)),el('div','small mono',hsl(c)));
  var m=el('div','meter');
  [['Surface',c.surfaceShare],['Text',c.textShare]].forEach(function(x){var row=el('div','meter-r');var bar=el('div','meter-bar');var fill=el('i');fill.style.width=Math.max(x[1]>0?3:0,Math.round(x[1]*100))+'%';bar.appendChild(fill);add(row,el('span','small',x[0]),bar,el('span','small mono',pct(x[1])));m.appendChild(row)});
  info.appendChild(m);add(b,top,info);b.addEventListener('click',function(){copyText(colorText(c),'Color')});return b;
}
function renderColor(){
  var s=sec('color','01','Color','Ranked by real use: backgrounds by the screen area they cover, text by size and frequency. Near-identical values are merged. Roles are inferred.');
  if(!DS.palette.length){s.body.appendChild(empty('No colors were sampled.'));return s}
  var rib=el('div','ribbon');DS.palette.slice(0,10).forEach(function(c){var seg=el('button','rib-seg');seg.type='button';paint(seg,'backgroundColor',c.hex);paint(seg,'color',inkFor(c.hex));seg.style.flexGrow=String(Math.max(0.04,c.share)*100);seg.setAttribute('title',c.hex.toUpperCase()+' · '+pct(c.share));seg.appendChild(el('span','mono',c.share>=0.06?c.hex.toUpperCase():''));seg.addEventListener('click',function(){copyText(colorText(c),'Color')});rib.appendChild(seg)});
  var fmtBar=el('div','chips');[['hex','HEX'],['rgb','RGB'],['hsl','HSL']].forEach(function(f){var b=btn(f[1],function(){colorFmt=f[0];Array.prototype.forEach.call(fmtBar.children,function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');copyHint.textContent='Click a color to copy it as '+f[1]});b.setAttribute('aria-pressed',String(f[0]===colorFmt));fmtBar.appendChild(b)});
  var copyHint=el('span','small','Click a color to copy it as HEX');var tool=el('div','bar');add(tool,fmtBar,copyHint);
  var grid=el('div','sw-grid');DS.palette.slice(0,12).forEach(function(c){grid.appendChild(swatchCard(c))});
  add(s.body,rib,tool,grid);
  if(!DS.accent.detected)add(s.body,el('p','callout',DS.accent.note));
  add(s.body,el('h3','sub','Contrast of text on its actual background'),el('p','small','Only pairs that really occur on the page. Text over photos or gradients cannot be measured and is not included. AA needs 4.5 : 1 (3 : 1 for large text), AAA needs 7 : 1.'));
  var cg=el('div','ct-grid');
  DS.contrast.slice(0,8).forEach(function(p){var t=el('div','ct');var demo=el('div','ct-demo','Aa');paint(demo,'backgroundColor',p.background);paint(demo,'color',p.foreground);
    var meta=el('div','ct-meta');add(meta,el('div','ct-ratio mono',p.ratio.toFixed(2)+' : 1'),el('div','small mono',p.foreground.toUpperCase()+' on '+p.background.toUpperCase()));
    var badges=el('div','ct-badges');add(badges,el('span','chip '+(p.aa?'ok':'inf'),p.aa?'AA pass':(p.aaLarge?'AA large only':'AA fail')),p.aaa?el('span','chip ok','AAA'):null);meta.appendChild(badges);add(t,demo,meta);cg.appendChild(t)});
  s.body.appendChild(DS.contrast.length?cg:empty('No text/background pairs could be evaluated.'));
  return s;
}

function sizeStyle(node,t,fallbackSize){
  node.style.fontFamily=fontStack(t.family);
  var px=parseFloat(t.fontSize)||16;if(px>64)px=64;node.style.fontSize=px+'px';
  if(/^(\d{3}|normal|bold)$/.test(t.fontWeight))node.style.fontWeight=t.fontWeight;
  if(/^[0-9.]+px$/.test(t.lineHeight)){var lh=parseFloat(t.lineHeight),full=parseFloat(t.fontSize)||16;node.style.lineHeight=String(Math.max(0.9,Math.min(2,lh/full)))}
  if(/^-?[0-9.]+px$/.test(t.letterSpacing)){var scale=px/(parseFloat(t.fontSize)||16);node.style.letterSpacing=(parseFloat(t.letterSpacing)*scale)+'px'}
  if(/^(uppercase|lowercase|capitalize)$/.test(t.textTransform))node.style.textTransform=t.textTransform;
}
function tagLabel(t){var n=/^h([1-6])$/.exec(t.tag);if(n)return 'Heading '+n[1];if(t.tag==='p')return 'Body';if(t.tag==='a')return 'Link';if(t.tag==='button')return 'Button';return 'Text'}
function renderType(){
  var s=sec('type','02','Typography','Set in the site\'s own typeface where the font file was captured. Each row is a distinct style found on the page, largest first.');
  if(!DS.typeScale.length){s.body.appendChild(empty('No text styles were sampled.'));return s}
  var primary=DS.typeScale[0],cv=roleOf('canvas'),tx=roleOf('text');
  var stage=el('div','stage');if(cv)paint(stage,'backgroundColor',cv.hex);if(tx)paint(stage,'color',tx.hex);
  var fams=[];DS.typeScale.forEach(function(t){if(fams.indexOf(t.family)<0)fams.push(t.family)});
  var head=el('div','spec-head');var big=el('div','spec-aa','Aa');big.style.fontFamily=fontStack(fams[0]);
  var side=el('div','spec-side');var nm=el('div','spec-name',fams[0]);nm.style.fontFamily=fontStack(fams[0]);
  var al=el('div','spec-alpha','ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 &');al.style.fontFamily=fontStack(fams[0]);
  var files=DS.fontFaces.filter(function(f){return f.family.toLowerCase()===fams[0].toLowerCase()});
  add(side,nm,al,el('div','small',files.length?plural(files.length,'font file')+' captured ('+files.map(function(f){return f.format}).filter(function(v,i,a){return a.indexOf(v)===i}).join(', ')+')':'Font file not captured: previews use the system fallback.'));
  add(head,big,side);stage.appendChild(head);
  DS.typeScale.slice(0,14).forEach(function(t){var row=el('div','trow');var meta=el('div','tmeta');
    add(meta,el('div','tname',tagLabel(t)),el('div','tspec mono',t.fontSize+' / '+t.lineHeight),el('div','tspec mono','wt '+t.fontWeight+(t.letterSpacing!=='normal'?' · '+t.letterSpacing:'')+(t.textTransform!=='none'?' · '+t.textTransform:'')),el('div','tspec',t.occurrences+'× · '+t.family));
    var samp=el('div','tsamp',t.sample||'The quick brown fox jumps over the lazy dog');sizeStyle(samp,t);
    if(parseFloat(t.fontSize)>64)meta.appendChild(el('div','tspec','shown at 64 px'));
    add(row,meta,samp);stage.appendChild(row)});
  s.body.appendChild(stage);
  if(fams.length>1)add(s.body,el('p','small','Other families on the page: '+fams.slice(1).join(', ')+'.'));
  add(s.body,el('p','small','Font files are third-party and shown here only for local reference. Obtain a licence before using them.'));
  return s;
}

function renderShape(){
  var s=sec('shape','03','Shape & depth','Corner radii and shadows computed on real elements, with how many elements use each.');
  var grid=el('div','shape-grid');
  DS.shape.radii.forEach(function(r){var v=safeRadius(r.value);if(!v)return;var b=el('div','shape');var box=el('div','shape-box');box.style.borderRadius=v;add(b,box,el('div','mono small',r.value),el('div','small',plural(r.occurrences,'element')));grid.appendChild(b)});
  DS.shape.shadows.forEach(function(r){var v=safeShadow(r.value);if(!v)return;var b=el('div','shape');var box=el('div','shape-box lift');box.style.boxShadow=v;add(b,box,el('div','mono small shadowval',r.value),el('div','small',plural(r.occurrences,'element')));grid.appendChild(b)});
  s.body.appendChild(grid.children.length?grid:empty('No rounded corners or shadows were observed: the design is flat with sharp corners.'));
  return s;
}

function renderTokens(){
  var s=sec('tokens','04','Tokens the site defines','The CSS variables and width breakpoints declared in the stylesheets that could be read. Inline <style> blocks are not read.');
  var bps=DS.tokens.filter(function(t){return t.tokenType==='breakpoint'});var seen={},vals=[];bps.forEach(function(b){var v=pxOf(b.value);if(v&&!seen[v]){seen[v]=1;vals.push({v:v,label:b.name+' '+b.value})}});vals.sort(function(a,b){return a.v-b.v});
  if(vals.length){var scale=el('div','bp');var max=Math.max(1600,vals[vals.length-1].v*1.05);vals.forEach(function(b){var t=el('div','bp-t');t.style.left=Math.min(97,(b.v/max)*100)+'%';add(t,el('span','bp-l mono',Math.round(b.v)+''),el('span','bp-s small',b.label.split(' ')[0]));scale.appendChild(t)});add(s.body,el('h3','sub','Breakpoints (px)'),scale)}
  var props=DS.tokens.filter(function(t){return t.tokenType==='custom-property'});
  if(!props.length){add(s.body,empty('No CSS custom properties were found in the readable stylesheets.'));return s}
  var bar=el('div','bar');var q=el('input');q.type='search';q.placeholder='Filter variables…';q.setAttribute('aria-label','Filter variables');bar.appendChild(q);add(s.body,el('h3','sub',plural(props.length,'CSS variable')),bar);
  var list=el('div','tok-list');s.body.appendChild(list);var limit=60;
  function draw(){var term=q.value.trim().toLowerCase();var items=props.filter(function(t){return !term||(t.name+' '+t.value).toLowerCase().indexOf(term)>=0});list.replaceChildren();
    items.slice(0,limit).forEach(function(t){var r=el('button','tok');r.type='button';var chip=el('i','sw');var col=safeColor(t.value);if(col){chip.style.backgroundColor=col}else chip.className='sw none';add(r,chip,el('span','tok-n mono',t.name),el('span','tok-v mono',t.value),el('span','chip',t.scope||''));r.addEventListener('click',function(){copyText(t.name+': '+t.value+';','Variable')});list.appendChild(r)});
    if(items.length>limit)list.appendChild(btn('Show more ('+(items.length-limit)+')',function(){limit+=100;draw()}));if(!items.length)list.appendChild(empty('No variables match.'))}
  q.addEventListener('input',draw);draw();return s;
}

function renderMarks(){
  var s=sec('marks','05','Marks & imagery','Logo candidates are guesses from placement and labels. Imagery is what the page loaded; the Media tab has every file.');
  var cands=P.brand.logoCandidates.filter(function(l){return safeLocal(l.localPath)});
  var bgbar=el('div','chips'),wrap=el('div','logo-grid');
  var site=roleOf('canvas');
  function setBg(mode){wrap.className='logo-grid bg-'+mode;Array.prototype.forEach.call(wrap.querySelectorAll('img'),function(im){im.style.backgroundColor=mode==='site'&&site?safeColor(site.hex):''})}
  var modes=(site?[['site','Site background']]:[]).concat([['light','Light'],['dark','Dark'],['check','Checker']]);
  modes.forEach(function(b,i){var x=btn(b[1],function(){setBg(b[0]);Array.prototype.forEach.call(bgbar.children,function(c){c.setAttribute('aria-pressed','false')});x.setAttribute('aria-pressed','true')});x.setAttribute('aria-pressed',String(i===0));bgbar.appendChild(x)});wrap.className='logo-grid bg-check';
  if(cands.length){cands.slice(0,4).forEach(function(l){var c=el('div','logo');var im=el('img');im.setAttribute('src',safeLocal(l.localPath));im.setAttribute('alt',l.alt||'logo candidate');var cap=el('div','logo-cap');add(cap,el('span','chip inf','inferred · '+Math.round(l.confidence*100)+'%'),el('div','small',l.evidence.join(' · ')));add(c,im,cap);wrap.appendChild(c)});add(s.body,bgbar,wrap);setBg(modes[0][0])}
  else add(s.body,empty('No logo candidate met the evidence threshold (it needs at least two signals such as header placement, a home link or a logo label).'));
  var icons=P.brand.icons.filter(function(i){return safeLocal(i.localPath)});
  if(icons.length){var ic=el('div','icons');icons.slice(0,6).forEach(function(i){var im=el('img');im.setAttribute('src',safeLocal(i.localPath));im.setAttribute('alt','icon');ic.appendChild(im)});add(s.body,el('h3','sub','Icons'),ic)}
  var imgs=P.media.filter(function(m){return m.kind==='image'&&safeLocal(m.localPath)}).sort(function(a,b){return b.bytes-a.bytes}).slice(0,10);
  if(imgs.length){var gal=el('div','gallery');imgs.forEach(function(m,i){var f=el('a','g'+(i===0?' g-big':''));f.setAttribute('href','#media');var im=el('img');im.setAttribute('src',safeLocal(m.localPath));im.setAttribute('alt',m.alt||'');im.setAttribute('loading','lazy');f.appendChild(im);gal.appendChild(f)});
    add(s.body,el('h3','sub','Imagery'),gal,el('p','small',P.media.filter(function(m){return m.kind==='image'}).length+' images and '+P.media.filter(function(m){return m.kind==='svg'}).length+' SVGs stored. Open the Media tab for all of them.'))}
  return s;
}

function renderVoice(){
  var s=sec('voice','06','Voice & structure','How the page speaks and how it is organised.');
  var two=el('div','grid wide');
  var hc=el('div','card');add(hc,el('h3','','Headlines in page order'));var ol=el('ul','outline');P.content.headlines.slice(0,10).forEach(function(h){ol.appendChild(el('li','l'+h.level,h.text))});hc.appendChild(P.content.headlines.length?ol:el('p','small','No headings were observed.'));
  var nc=el('div','card');add(nc,el('h3','','Navigation labels'));var seen={},labels=[];P.navigation.internal.forEach(function(l){var t=l.text.replace(/\s+/g,' ').trim();if(t&&!seen[t.toLowerCase()]&&labels.length<16){seen[t.toLowerCase()]=1;labels.push(t)}});
  var chips=el('div','chips-wrap');labels.forEach(function(l){chips.appendChild(el('span','chip',l))});nc.appendChild(labels.length?chips:el('p','small','No internal links with text were observed.'));
  add(nc,el('p','small',plural(P.content.counts.words,'word')+' of visible text across '+plural(P.content.counts.blocks,'block')+'.'));
  add(two,hc,nc);s.body.appendChild(two);return s;
}

function renderTake(){
  var s=sec('take','07','Take it with you','Everything above, as files.');
  var g=el('div','grid wide');
  function file(name,desc,action){var c=el('div','card');add(c,el('div','mono take-n',name),el('p','small',desc));if(action)c.appendChild(action);return c}
  var open=function(h,t){var a=el('a','btn',t);a.setAttribute('href',h);return a};
  add(g,file('tokens.css','Palette, type sizes and radii as CSS custom properties.',btn('Copy CSS variables',function(){copyText(css(),'CSS variables')},'primary')),
    file('design-tokens.json','The same tokens in the W3C design-token format that design tools import.',btn('Copy token JSON',function(){copyText(D.tokens.json,'Tokens')})),
    file('Tailwind theme','A starting theme.extend block built from the palette, families and radii.',btn('Copy Tailwind config',function(){copyText(tailwind(),'Tailwind config')})),
    file('site-profile.json','Everything in this viewer in one structured file for AI and tools.',btn('Copy an AI prompt starter',function(){copyText(AI_PROMPT,'Prompt')})),
    file('brief.md','A readable summary to paste into a proposal.',open('brief.md','Open brief.md')));
  s.body.appendChild(g);return s;
}

renderers.design=function(){
  var root=el('div','design');
  var hd=el('div','page-head');var left=el('div');add(left,el('h1','',P.site.title||P.site.host));if(P.site.description)add(left,el('p','lead',P.site.description));
  var meta=el('div','meta');add(meta,link(P.site.url,P.site.url),el('span','','Captured '+new Date(P.site.capturedAt).toLocaleString()),el('span','',(P.site.viewport||'desktop')+' · '+(P.site.colorScheme||'light')+' scheme'),el('span','',plural(P.site.pagesCaptured,'page')));left.appendChild(meta);
  add(hd,left);
  var st=el('div','status '+P.site.status);add(st,el('i'),el('span','',P.site.status==='success'?'Within limits':P.site.status==='partial'?'Partial capture':'Capture failed'));st.setAttribute('title',(STATUS[P.site.status]||STATUS.partial)[1]);
  var tools=el('div','tools');add(tools,st,btn('Copy CSS variables',function(){copyText(css(),'CSS variables')},'primary'));hd.appendChild(tools);
  add(root,hd,jump(root));
  [renderDna,renderColor,renderType,renderShape,renderTokens,renderMarks,renderVoice,renderTake].forEach(function(f){root.appendChild(f())});
  return root;
};

renderers.content=function(){
  var root=el('div');add(root,el('h1','','Content'),el('p','lead','Every text block the browser rendered, in page order, with where it sits on the page.'));
  var bar=el('div','bar');var q=el('input');q.type='search';q.placeholder='Search text…';q.setAttribute('aria-label','Search text');
  var regionSel=el('select');regionSel.setAttribute('aria-label','Page region');var regions=['all'];copyFindings().forEach(function(f){var r=f.region||'body';if(regions.indexOf(r)<0)regions.push(r)});regions.forEach(function(r){var o=el('option','',r==='all'?'All regions':r);o.value=r;regionSel.appendChild(o)});
  var hid=el('input');hid.type='checkbox';var cons=el('input');cons.type='checkbox';
  var l1=el('label');add(l1,hid,'hidden text');var l2=el('label');add(l2,cons,'cookie/consent candidates');
  var cp=btn('Copy visible text',function(){copyText(current().map(function(f){return f.text}).join('\n\n'),'Text')});
  add(bar,q,regionSel,l1,l2,cp);add(root,bar);
  var two=el('div','twocol');var side=el('div','card');add(side,el('h3','','Outline'));var ol=el('ul','outline');
  P.content.headlines.forEach(function(h){ol.appendChild(el('li','l'+h.level,h.text))});side.appendChild(P.content.headlines.length?ol:empty('No headings'));
  var list=el('div','card');var count=el('div','small');
  function current(){var term=q.value.trim().toLowerCase();return copyFindings().filter(function(f){
    if(f.hidden&&!hid.checked)return false;if(f.consentCandidate&&!cons.checked)return false;
    if(regionSel.value!=='all'&&(f.region||'body')!==regionSel.value)return false;return !term||f.text.toLowerCase().indexOf(term)>=0})}
  function draw(){var items=current();list.replaceChildren();count.textContent=plural(items.length,'block')+(items.length>300?' (showing first 300; use search)':'');list.appendChild(count);
    if(!items.length)list.appendChild(empty('Nothing matches.'));
    items.slice(0,300).forEach(function(f){var b=el('div','block');b.appendChild(el('div','',f.text));var tags=el('div','tags');tags.appendChild(el('span','chip',f.region||'body'));tags.appendChild(el('span','chip',f.headingLevel?'H'+f.headingLevel:f.tag));if(f.hidden)tags.appendChild(el('span','chip inf','hidden'));if(f.consentCandidate)tags.appendChild(el('span','chip inf','consent candidate'));b.appendChild(tags);list.appendChild(b)})}
  [q,regionSel,hid,cons].forEach(function(n){n.addEventListener('input',draw);n.addEventListener('change',draw)});
  add(two,side,list);add(root,two);draw();return root;
};

var selectedKind='all';
function openDetail(m){
  detail.replaceChildren();var close=btn('Close',function(){detail.hidden=true});close.className='primary';
  add(detail,close,el('h2','',m.localPath.split('/').pop()));
  var p=safeLocal(m.localPath);if((m.kind==='image'||m.kind==='svg'||m.kind==='screenshot')&&p){var im=el('img','preview');im.setAttribute('src',p);im.setAttribute('alt',m.alt||'preview');detail.appendChild(im)}
  var dl=el('dl');function row(k,v){if(v===undefined||v==='')return;add(dl,el('dt','',k),el('dd','',v))}
  row('Type',m.kind+' · '+m.mimeType);row('Size',fmtBytes(m.bytes));row('Dimensions',m.width?m.width+' × '+m.height+' px':'');row('Form',m.representation==='sanitized'?'sanitized derivative (active SVG content removed)':m.representation==='rendered'?'rendered by this tool':'byte-for-byte original');
  row('Role',m.role);row('Alt text',m.alt);row('Source URL',m.url);row('SHA-256',m.sha256);row('Used by',plural(m.usedBy,'finding'));add(detail,dl);
  if(p){var a=el('a','btn','Open stored file');a.setAttribute('href',p);a.setAttribute('target','_blank');a.setAttribute('rel','noopener');detail.appendChild(a)}
  var used=F.filter(function(f){return f.resourceId===m.id});if(used.length){add(detail,el('h3','','Where it was found'));used.slice(0,10).forEach(function(f){f.usages.slice(0,3).forEach(function(u){add(detail,el('div','small tight',(u.selector||'(no selector)')+' · '+(u.discovery)+' · '+(u.viewport||'desktop')+'/'+(u.colorScheme||'light')))})})}
  add(detail,el('p','small','Third-party asset: rights remain with its owner. Use for reference only.'));detail.hidden=false;close.focus();
}
renderers.media=function(){
  var root=el('div');add(root,el('h1','','Media'),el('p','lead','Everything stored under media/. Click an item for details, provenance and the file.'));
  var kinds=[['all','All'],['image','Images'],['svg','SVG'],['font','Fonts'],['screenshot','Screenshots']];var chips=el('div','chips');var grid=el('div','grid');grid.id='mediagrid';var pv=0;var pvBtn=btn('Preview background: checker',function(){pv=(pv+1)%3;grid.classList.remove('pvdark','pvmid');if(pv===1)grid.classList.add('pvdark');if(pv===2)grid.classList.add('pvmid');pvBtn.textContent='Preview background: '+['checker','dark','mid-grey'][pv]});
  function draw(){grid.replaceChildren();var items=P.media.filter(function(m){return selectedKind==='all'||m.kind===selectedKind});
    if(!items.length){grid.appendChild(empty('Nothing in this category.'));return}
    items.forEach(function(m){var t=el('button','card tile');t.type='button';var th=el('div','thumb');var p=safeLocal(m.localPath);
      if(m.kind==='font'||!p)th.appendChild(el('span','aa','Aa'));else{var im=el('img');im.setAttribute('src',p);im.setAttribute('alt',m.alt||'');im.setAttribute('loading','lazy');th.appendChild(im)}
      var cap=el('div','cap');add(cap,el('b','',m.localPath.split('/').pop().replace(/-[a-f0-9]{16,}(?=\.)/,'')),el('span','small',m.kind+' · '+fmtBytes(m.bytes)+(m.width?' · '+m.width+'×'+m.height:'')));
      add(t,th,cap);t.addEventListener('click',function(){openDetail(m)});grid.appendChild(t)})}
  kinds.forEach(function(k){var n=k[0]==='all'?P.media.length:P.media.filter(function(m){return m.kind===k[0]}).length;var b=btn(k[1]+' '+n,function(){selectedKind=k[0];Array.prototype.forEach.call(chips.children,function(c){c.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');draw()});b.setAttribute('aria-pressed',String(k[0]===selectedKind));chips.appendChild(b)});
  add(root,chips,el('div','tight'),pvBtn,el('div','tight'),grid);draw();return root;
};

renderers.links=function(){
  var root=el('div');add(root,el('h1','','Structure & contact'),el('p','lead','Links found on the captured page(s). Social networks are inferred from link domains.'));
  var q=el('input');q.type='search';q.placeholder='Filter links…';q.setAttribute('aria-label','Filter links');var bar=el('div','bar');bar.appendChild(q);add(root,bar);
  var c=P.navigation.contact;var ct=el('div','card');add(ct,el('h3','','Contact points'));
  var lines=[];c.emails.forEach(function(e){lines.push(link(e,'mailto:'+e))});c.phones.forEach(function(p){lines.push(link(p,'tel:'+p))});
  if(!lines.length)ct.appendChild(el('div','small','No email or phone links were observed.'));lines.forEach(function(l){var d=el('div','tight');d.appendChild(l);ct.appendChild(d)});add(root,ct);
  var holder=el('div');add(root,holder);
  function table(title,items,extra){var s=section(title+' ('+items.length+')');if(!items.length){s.appendChild(empty('None observed.'));return s}
    var tb=el('table');var h=el('tr');(extra?['Network','Text','URL']:['Text','URL']).forEach(function(x){h.appendChild(el('th','',x))});tb.appendChild(h);
    items.forEach(function(i){var r=el('tr');if(extra)r.appendChild(el('td','',i.network));r.appendChild(el('td','',i.text||'—'));var td=el('td');td.appendChild(link(i.url,i.url));r.appendChild(td);tb.appendChild(r)});s.appendChild(tb);return s}
  function draw(){var term=q.value.trim().toLowerCase();function f(a){return a.filter(function(i){return !term||(i.text+' '+i.url).toLowerCase().indexOf(term)>=0})}
    holder.replaceChildren();holder.appendChild(table('Internal links',f(P.navigation.internal)));holder.appendChild(table('Social profiles (inferred)',f(P.navigation.social),true));holder.appendChild(table('External links',f(P.navigation.external)))}
  q.addEventListener('input',draw);draw();
  var sd=P.identity.structuredData;if(sd.length){add(root,el('h2','','Structured data the site publishes about itself'));sd.forEach(function(s){var d=el('div','card');add(d,el('h3','',(s.type||'Entity')+(s.name?' — '+s.name:'')));['url','telephone','email','address','logo'].forEach(function(k){if(s[k])add(d,el('div','small tight',k+': '+s[k]))});add(root,d)})}
  return root;
};

var WHY={
  REQUEST_BLOCKED:['Request blocked','The safety policy or a size/rate limit stopped this request. The tool never sends POST requests, never reaches private networks, and caps file sizes.'],
  ASSET_SKIPPED:['Asset skipped','A referenced file could not be fetched under the same limits (too large, unsupported type such as video, or blocked).'],
  ASSET_NOT_STORED:['Asset not stored','The image was seen on the page but its file could not be saved (blocked, too large, or an unsupported format).'],
  FONT_NOT_LOADED:['Font declared but not loaded','The stylesheet names this font but the page never loaded it during capture, so it is not stored.'],
  IMAGE_DECODE_FAILED:['Image did not decode','The browser could not render one or more images.'],
  DOM_LIMIT:['Page limit reached','The page was larger than the inspection limits; some elements were not examined.'],
  JSON_LD_INVALID:['Structured data skipped','Malformed or oversized JSON-LD was ignored.'],
  CSS_PARSE_FAILED:['Stylesheet partly unreadable','A stylesheet could not be fully parsed.'],
  SVG_SANITIZED:['SVG cleaned','Scripts or unsupported parts were removed from an SVG for safety.'],
  SVG_SKIPPED:['SVG rejected','An inline SVG could not be made safe and was skipped.'],
  ASSET_REDIRECT:['Redirect skipped','A supplemental asset redirected; redirects are not followed for safety.'],
  HTTP_ERROR:['HTTP error','A resource returned an error status.'],
  PAGE_LOAD_SLOW:['Page was slow to finish loading','The page kept loading media after the wait limit. The capture continued with what had rendered by then, so lower parts of the page may be thinner.'],
  SCREENSHOT_LIMIT:['Screenshot too large','The screenshot exceeded the per-file size limit.']
};
renderers.coverage=function(){
  var root=el('div');var cv=P.coverage;add(root,el('h1','','Coverage'),el('p','lead','What was captured, what was not, and why. Read this before relying on the inventory.'),banner());
  var g=el('div','grid stats');add(g,stat(cv.requestsObserved-cv.requestsBlocked.length,'requests received','coverage'),stat(cv.requestsBlocked.length,'requests blocked or failed','coverage'),stat(cv.resources,'files stored','media'),stat(cv.findings,'findings','explore'));add(root,g);
  add(root,section('Warnings, explained'));var groups={};cv.warnings.forEach(function(w){(groups[w.code]=groups[w.code]||[]).push(w.message)});
  var keys=Object.keys(groups);if(!keys.length)add(root,empty('No warnings.'));
  keys.forEach(function(k){var info=WHY[k]||[k,''];var c=el('div','card');add(c,el('h3','',info[0]+' · '+groups[k].length+'×'),info[1]?el('p','small',info[1]):null);
    var seen={};groups[k].filter(function(m){if(seen[m])return false;seen[m]=1;return true}).slice(0,12).forEach(function(m){c.appendChild(el('div','small tight mono',m))});root.appendChild(el('div','tight'));root.appendChild(c)});
  add(root,section('Blocked or failed requests ('+cv.requestsBlocked.length+')'));
  if(cv.requestsBlocked.length){var tb=el('table');var h=el('tr');['Method','URL'].forEach(function(x){h.appendChild(el('th','',x))});tb.appendChild(h);cv.requestsBlocked.forEach(function(r){var tr=el('tr');tr.appendChild(el('td','',r.method));tr.appendChild(el('td','mono',r.url));tb.appendChild(tr)});root.appendChild(tb)}else root.appendChild(empty('None.'));
  add(root,section('Not supported by this version'));var u=el('div','card');cv.unsupported.forEach(function(x){u.appendChild(el('div','small tight','• '+x))});add(root,u);
  var cav=el('p','small',cv.caveat);add(root,cav);
  if(P.pages.length>1){add(root,section('Pages'));var pt=el('table');P.pages.forEach(function(p){var tr=el('tr');[p.url,p.status,p.resources+' resources',p.findings+' findings'].forEach(function(v){tr.appendChild(el('td','',v))});pt.appendChild(tr)});add(root,pt)}
  return root;
};

renderers.explore=function(){
  var root=el('div');add(root,el('h1','','Raw data'),el('p','lead','Search every raw record with its provenance. This is the same data as manifest.json.'));
  var bar=el('div','bar');var q=el('input');q.type='search';q.placeholder='Search everything…';q.setAttribute('aria-label','Search everything');var sel=el('select');sel.setAttribute('aria-label','Record type');
  var entries=RES.map(function(r){return{type:r.purpose||'resource',label:r.localPath,value:r}}).concat(F.map(function(f){return{type:f.kind,label:f.text||f.alt||f.title||f.family||f.url||f.color||f.kind,value:f}}));
  var types=['all'];entries.forEach(function(e){if(types.indexOf(e.type)<0)types.push(e.type)});types.forEach(function(t){var o=el('option','',t==='all'?'All types':t);o.value=t;sel.appendChild(o)});
  var out=el('div'),cnt=el('div','small'),limit=200;
  function draw(){var term=q.value.trim().toLowerCase();var items=entries.filter(function(e){return(sel.value==='all'||e.type===sel.value)&&(!term||JSON.stringify(e.value).toLowerCase().indexOf(term)>=0)});
    out.replaceChildren();cnt.textContent=plural(items.length,'record');if(!items.length)out.appendChild(empty('No records match.'));
    items.slice(0,limit).forEach(function(e){var row=el('div','row');add(row,el('span','chip t',e.type),el('span','',String(e.label).slice(0,200)));var pre=null;
      row.addEventListener('click',function(){if(pre){pre.remove();pre=null;return}pre=el('pre','json',JSON.stringify(e.value,null,2));row.after(pre)});out.appendChild(row)});
    if(items.length>limit){var more=btn('Show more',function(){limit+=200;draw()});out.appendChild(more)}}
  [q,sel].forEach(function(n){n.addEventListener('input',draw)});add(bar,q,sel,cnt);add(root,bar,out);draw();return root;
};

function route(){var id=(location.hash||'#design').slice(1);if(id==='overview'||id==='brand')id='design';if(!renderers[id])id='design';
  Array.prototype.forEach.call(document.querySelectorAll('nav.tabs a'),function(a){if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  detail.hidden=true;var pg=renderers[id]();var h1=pg.querySelector('h1');var ti=0;tabs.forEach(function(t,i){if(t[0]===id)ti=i});if(h1)h1.before(el('div','eyebrow',('0'+(ti+1)).slice(-2)+' / '+tabs[ti][1]));view.replaceChildren(pg);window.scrollTo(0,0);document.title=P.site.host+' · '+id+' · Website Intelligence'}
var counts={design:P.design.palette.length,content:P.content.counts.blocks,media:P.media.length,links:P.navigation.internal.length+P.navigation.external.length+P.navigation.social.length,coverage:P.coverage.warnings.length+P.coverage.requestsBlocked.length,explore:RES.length+F.length};
var nav=document.getElementById('tabs');tabs.forEach(function(t,i){var a=el('a');a.setAttribute('href','#'+t[0]);add(a,el('span','ix',('0'+(i+1)).slice(-2)),el('span','',t[1]),el('span','cnt',counts[t[0]]===undefined?'':counts[t[0]]));nav.appendChild(a)});
var ss=document.getElementById('sstat');ss.className='sstat '+P.site.status;ss.lastChild.textContent=P.site.status==='success'?'Within limits':P.site.status==='partial'?'Partial capture':'Capture failed';
document.getElementById('host').textContent=P.site.host;
window.addEventListener('hashchange',route);document.addEventListener('keydown',function(e){if(e.key==='Escape')detail.hidden=true});route();
})();`;
