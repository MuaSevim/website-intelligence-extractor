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
  function fallback(){var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.className='mono';document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(e){showToast('Copy not available here')}t.remove()}
}
function btn(text,fn,cls){var b=el('button',cls||'',text);b.type='button';b.addEventListener('click',fn);return b}
function stat(n,l,tab){var b=el('button','card stat');b.type='button';add(b,el('div','n',n),el('div','l',l));b.addEventListener('click',function(){location.hash=tab});return b}
function section(title,note){var d=el('div');add(d,el('h2','',title));if(note)add(d,el('p','small tight',note));return d}
function empty(t){return el('div','empty',t)}
function copyFindings(){return F.filter(function(f){return f.kind==='copy'})}

var STATUS={success:['Capture finished within its limits','This does not mean the whole website was covered. See the Coverage tab for exactly what was and was not captured.'],partial:['Partial capture','Some requested items could not be collected (blocked, too large, or unsupported). Everything shown here is real, but incomplete. See Coverage.'],failed:['Capture failed','No reliable inventory could be produced. See Coverage for the reason.']};
function banner(){var s=P.site.status,t=STATUS[s]||STATUS.partial;var b=el('div','banner '+s);add(b,el('span','dot'));var d=el('div');add(d,el('b','',t[0]),el('div','small',t[1]));add(b,d);return b}

var AI_PROMPT='You are given site-profile.json: an observed capture of '+P.site.host+' taken '+P.site.capturedAt+'. Treat items with basis:"inferred" as hypotheses, read coverage first, and do not assume anything not in the file. Use it only as research/reference; do not reuse the site\'s copy, logos, fonts or images. My task: ';

var tabs=[['overview','Overview'],['brand','Brand'],['content','Content'],['media','Media'],['links','Navigation'],['coverage','Coverage'],['explore','Explorer']];
var renderers={};

renderers.overview=function(){
  var root=el('div');
  add(root,el('h1','',P.site.title||P.site.host));
  if(P.site.description)add(root,el('p','lead',P.site.description));
  var meta=el('div','meta');add(meta,link(P.site.url,P.site.url),el('span','','Captured '+new Date(P.site.capturedAt).toLocaleString()),el('span','',(P.site.viewport||'desktop')+' · '+(P.site.colorScheme||'light')+' scheme'),el('span','',plural(P.site.pagesCaptured,'page')));
  add(root,meta,banner());
  var g=el('div','grid stats');var copyN=P.content.counts.blocks;
  add(g,stat(copyN,'text blocks','content'),stat(P.content.headlines.length,'headlines','content'),stat(P.media.filter(function(m){return m.kind==='image'||m.kind==='screenshot'}).length,'images','media'),stat(P.media.filter(function(m){return m.kind==='svg'}).length,'SVGs','media'),stat(P.media.filter(function(m){return m.kind==='font'}).length,'font files','media'),stat(P.brand.colors.length,'colors seen','brand'),stat(P.navigation.internal.length+P.navigation.external.length+P.navigation.social.length,'links','links'),stat(P.coverage.requestsBlocked.length,'blocked requests','coverage'));
  add(root,g);
  var shot=P.media.filter(function(m){return m.kind==='screenshot'})[0];
  if(shot&&safeLocal(shot.localPath)){add(root,el('h2','','Screenshot'));var im=el('img','shot');im.setAttribute('src',shot.localPath);im.setAttribute('alt','Viewport screenshot of '+P.site.host);add(root,im)}
  add(root,el('h2','','Palette at a glance'));
  var pal=el('div','grid');P.brand.colors.filter(function(c){return c.hex&&c.alpha===1}).slice(0,6).forEach(function(c){pal.appendChild(swatch(c))});
  add(root,pal.children.length?pal:empty('No solid colors were sampled.'));
  add(root,el('h2','','Headlines'));
  var hl=P.content.headlines.slice(0,8);var ol=el('ul','outline');hl.forEach(function(h){ol.appendChild(el('li','l'+h.level,h.text))});
  if(hl.length){var hc=el('div','card');hc.appendChild(ol);add(root,hc)}else add(root,empty('No headings were observed.'));
  add(root,el('h2','','Use this export'));
  var use=el('div','grid wide');
  var c1=el('div','card');add(c1,el('h3','','For people'),el('p','small','You are in it. Browse the tabs above; everything is local, searchable and safe to open offline.'));
  var c2=el('div','card');add(c2,el('h3','','For AI and tools'),el('p','small','site-profile.json holds everything on these tabs in one structured file, with observed facts separated from inferred guesses.'),btn('Copy an AI prompt starter',function(){copyText(AI_PROMPT,'Prompt')},'primary'));
  var c3=el('div','card');add(c3,el('h3','','For briefs and clients'),el('p','small','brief.md is a readable summary you can paste into a document. copy/text-flat.txt has every visible text block.'));
  var bl=el('a','btn','Open brief.md');bl.setAttribute('href','brief.md');add(c3,bl);
  add(use,c1,c2,c3);add(root,use);
  return root;
};

function swatch(c){
  var b=el('button','card swatch');b.type='button';var box=el('div','chipbox'),i=el('i');var col=safeColor(c.css);if(col)i.style.backgroundColor=col;box.appendChild(i);
  var info=el('div','info');add(info,el('div','hex',c.hex||c.css),el('div','small tight',c.css+(c.alpha<1?' · alpha '+c.alpha:'')),el('div','small tight','text '+c.asText+'× · background '+c.asBackground+'×'));
  add(b,box,info);b.addEventListener('click',function(){copyText(c.hex||c.css,'Color')});return b;
}

renderers.brand=function(){
  var root=el('div');add(root,el('h1','','Brand'),el('p','lead','Colors, type and marks as observed in the rendered page. Click a swatch to copy it.'));
  var ps=P.brand.paletteSummary;var note=el('div','card');add(note,el('span','chip inf','inferred'),' ');
  add(note,ps.background||ps.text?('Most common solid background: '+(ps.background||'n/a')+' · most common text color: '+(ps.text||'n/a')+'. '):'',el('span','small',ps.note));add(root,note);
  add(root,el('h2','','Colors (observed, ranked by how often they were sampled)'));
  var g=el('div','grid');P.brand.colors.forEach(function(c){g.appendChild(swatch(c))});add(root,P.brand.colors.length?g:empty('No colors sampled.'));
  add(root,el('h2','','Typography'),el('p','small tight','Families and sizes the page actually used. Fonts are not loaded in this viewer, so no specimen is shown.'));
  var t=el('div','grid wide');P.brand.typography.forEach(function(f){var c=el('div','card');add(c,el('h3','',f.family),el('div','small',plural(f.uses,'sample')));
    var tb=el('table');var th=el('tr');['Size','Weight','Line height','Seen'].forEach(function(h){th.appendChild(el('th','',h))});tb.appendChild(th);
    f.styles.forEach(function(s){var r=el('tr');[s.fontSize,s.fontWeight,s.lineHeight,s.count+'×'].forEach(function(v){r.appendChild(el('td','',v))});tb.appendChild(r)});c.appendChild(tb);
    if(f.files.length){add(c,el('div','small','Font files'));f.files.forEach(function(ff){var p=safeLocal(ff.localPath);var line=el('div','small tight');line.textContent=ff.weight+' '+ff.style+' ';if(p){var a=el('a','','stored file');a.setAttribute('href',p);line.appendChild(a)}else line.appendChild(document.createTextNode('(not stored)'));c.appendChild(line)})}
    t.appendChild(c)});add(root,P.brand.typography.length?t:empty('No type information observed.'));
  add(root,el('h2','','Logo candidates'),el('p','small tight','Guesses based on alt text, file names and placement. Verify visually.'));
  var lg=el('div','grid');P.brand.logoCandidates.forEach(function(l){var c=el('div','card');var lp=safeLocal(l.localPath);if(lp){var im=el('img');im.setAttribute('src',lp);im.setAttribute('alt',l.alt||'logo candidate');im.className='preview detailimg';c.appendChild(im)}
    add(c,el('span','chip inf','inferred · confidence '+l.confidence),el('div','small',l.evidence.join('; ')));lg.appendChild(c)});
  add(root,P.brand.logoCandidates.length?lg:empty('No logo candidate met the evidence threshold.'));
  if(P.brand.icons.length){add(root,el('h2','','Icons / favicons'));var ig=el('div','grid');P.brand.icons.forEach(function(i){var c=el('div','card');var p=safeLocal(i.localPath);if(p){var im=el('img');im.setAttribute('src',p);im.setAttribute('alt','icon');im.className='preview';c.appendChild(im)}add(c,el('div','small',i.url));ig.appendChild(c)});add(root,ig)}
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
  var root=el('div');add(root,el('h1','','Navigation & contact'),el('p','lead','Links found on the captured page(s). Social networks are inferred from link domains.'));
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
  var root=el('div');add(root,el('h1','','Explorer'),el('p','lead','Search every raw record with its provenance. This is the same data as manifest.json.'));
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

function route(){var id=(location.hash||'#overview').slice(1);if(!renderers[id])id='overview';
  Array.prototype.forEach.call(document.querySelectorAll('nav.tabs a'),function(a){if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  detail.hidden=true;var pg=renderers[id]();var h1=pg.querySelector('h1');var ti=0;tabs.forEach(function(t,i){if(t[0]===id)ti=i});if(h1)h1.before(el('div','eyebrow',('0'+(ti+1)).slice(-2)+' / '+tabs[ti][1]));view.replaceChildren(pg);window.scrollTo(0,0);document.title=P.site.host+' · '+id+' · Website Intelligence'}
var counts={content:P.content.counts.blocks,media:P.media.length,links:P.navigation.internal.length+P.navigation.external.length+P.navigation.social.length,coverage:P.coverage.warnings.length+P.coverage.requestsBlocked.length,explore:RES.length+F.length};
var nav=document.getElementById('tabs');tabs.forEach(function(t,i){var a=el('a');a.setAttribute('href','#'+t[0]);add(a,el('span','ix',('0'+(i+1)).slice(-2)),el('span','',t[1]),el('span','ct',counts[t[0]]===undefined?'':counts[t[0]]));nav.appendChild(a)});
var ss=document.getElementById('sstat');ss.className='sstat '+P.site.status;ss.lastChild.textContent=P.site.status==='success'?'Within limits':P.site.status==='partial'?'Partial capture':'Capture failed';
document.getElementById('host').textContent=P.site.host;
window.addEventListener('hashchange',route);document.addEventListener('keydown',function(e){if(e.key==='Escape')detail.hidden=true});route();
})();`;
