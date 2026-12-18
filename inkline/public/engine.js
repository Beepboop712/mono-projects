(function () {
  'use strict';
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* ---------- colour helpers ---------- */
function rgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]}
function mix(a,b,t){const A=rgb(a),B=rgb(b);return'#'+A.map((v,i)=>Math.round(v*t+B[i]*(1-t)).toString(16).padStart(2,'0')).join('')}
function lum(h){const[r,g,b]=rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b}
const readable=h=>lum(h)>.42?'#101418':'#ffffff';

/* ---------- themes and palettes ---------- */
const SANS="'Instrument Sans',system-ui,'Segoe UI',Arial,sans-serif";
const THEMES={
  clean:{name:'Clean',bg:'#ffffff',ink:'#17202e',muted:'#5b6678',mode:'tint',radius:10,sw:1.6,font:SANS,scale:1},
  marker:{name:'Marker',bg:'#fbfaf4',ink:'#1b1b1d',muted:'#55555c',mode:'tint',radius:6,sw:2.4,font:"'Caveat','Segoe Print','Bradley Hand',cursive",scale:1.22,sketch:true},
  blueprint:{name:'Blueprint',bg:'#0e1a2c',ink:'#e7f0ff',muted:'#8ea7c9',mode:'outline',radius:4,sw:1.6,font:"'JetBrains Mono',ui-monospace,Menlo,monospace",scale:.86,dark:true},
  solid:{name:'Solid',bg:'#f2f4f8',ink:'#10151f',muted:'#566074',mode:'solid',radius:16,sw:0,font:"'Bricolage Grotesque','Instrument Sans',system-ui,Arial,sans-serif",scale:1},
  soft:{name:'Soft',bg:'#ffffff',ink:'#222a38',muted:'#667084',mode:'soft',radius:22,sw:0,font:SANS,scale:1}
};
const PALETTES={
  ocean:['#2563eb','#0d9488','#7c5cdb','#0284c7','#4f46e5','#0f766e'],
  sunset:['#e8590c','#d6336c','#e09200','#c2255c','#f76707','#c92a2a'],
  forest:['#2f9e44','#5c940d','#099268','#3b7a57','#0b7285','#8a7a12'],
  berry:['#a61e4d','#862e9c','#5f3dc4','#c2255c','#9c36b5','#364fc7'],
  slate:['#475569','#64748b','#334155','#52606d','#6b7280','#3f4b5c']
};
function makeStyle(tid,pid,scale){
  const T=THEMES[tid]||THEMES.clean, P=PALETTES[pid]||PALETTES.ocean;
  return{theme:T,bg:T.bg,ink:T.ink,muted:T.muted,scale:T.scale*scale,
    col(i){
      let c=P[i%P.length];
      if(T.dark)c=mix(c,'#ffffff',.55);
      let o;
      if(T.mode==='solid')o={fill:c,stroke:c,text:readable(c),sub:mix(readable(c),c,.82),bb:readable(c),bf:c};
      else if(T.mode==='soft')o={fill:mix(c,T.bg,.16),stroke:'none',text:T.ink,sub:T.muted,bb:c,bf:readable(c)};
      else if(T.mode==='outline')o={fill:mix(c,T.bg,.16),stroke:c,text:T.ink,sub:T.muted,bb:c,bf:readable(c)};
      else o={fill:mix(c,T.bg,.12),stroke:c,text:T.ink,sub:T.muted,bb:c,bf:readable(c)};
      o.accent=c;return o;
    }};
}

/* ---------- text measuring ---------- */
const mctx=document.createElement('canvas').getContext('2d');
function wrap(str,maxW,size,weight,font){
  str=String(str||'');if(!str.trim())return[];
  mctx.font=weight+' '+size+'px '+font;
  const out=[];
  for(const para of str.split('\n')){
    let line='';
    for(const w of para.split(/\s+/).filter(Boolean)){
      const t=line?line+' '+w:w;
      if(line&&mctx.measureText(t).width>maxW){out.push(line);line=w}else line=t;
    }
    if(line)out.push(line);
  }
  return out;
}

/* ---------- renderer ---------- */
const LH=1.28;
function renderSpec(spec,S,o){
  o=o||{};
  const uid=o.uid||'v', F=S.theme.font, sc=S.scale, fs=n=>Math.round(n*sc*10)/10;
  const sh=[],tx=[],T=S.theme;
  let W=960;const PAD=40;
  const G=(i,s)=>i==null?s:'<g class="hit" data-i="'+i+'">'+s+'</g>';
  const stroke=c=>c.stroke==='none'?'stroke="none"':'stroke="'+c.stroke+'" stroke-width="'+T.sw+'"';
  const box=(x,y,w,h,c,i,r)=>sh.push(G(i,'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(r==null?T.radius:r)+'" fill="'+c.fill+'" '+stroke(c)+'/>'));
  function text(str,x,y,w,size,weight,fill,anchor,i){
    const lines=wrap(str,w,size,weight,F);if(!lines.length)return 0;
    const lh=size*LH;
    const sp=lines.map((l,k)=>'<tspan x="'+x+'" y="'+(y+size*.92+k*lh).toFixed(1)+'">'+esc(l)+'</tspan>').join('');
    tx.push(G(i,'<text font-family="'+esc(F)+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'" text-anchor="'+(anchor||'start')+'">'+sp+'</text>'));
    return lines.length*lh;
  }
  const nlines=(s,w,size,weight)=>wrap(s,w,size,weight,F).length;
  const P=16;
  function cardH(it,w,opt){
    opt=opt||{};
    const ls=nlines(it.label,w-2*P,fs(19),700), ds=it.detail?nlines(it.detail,w-2*P,fs(14.5),400):0;
    return Math.max(P*2+(opt.badge?36:0)+ls*fs(19)*LH+(ds?8+ds*fs(14.5)*LH:0),52);
  }
  function drawCard(x,y,w,h,it,ci,opt){
    opt=opt||{};const c=S.col(ci),i=it._i;
    box(x,y,w,h,c,i);
    let ty=y+P;
    const cx=x+w/2,tx0=opt.center?cx:x+P,anc=opt.center?'middle':'start';
    if(opt.badge){
      const bx=opt.center?cx:x+P+14;
      sh.push(G(i,'<circle cx="'+bx+'" cy="'+(y+P+14)+'" r="14" fill="'+c.bb+'"/>'));
      if(opt.badge==='num')tx.push(G(i,'<text x="'+bx+'" y="'+(y+P+19)+'" text-anchor="middle" font-family="'+esc(F)+'" font-size="'+fs(14)+'" font-weight="700" fill="'+c.bf+'">'+(opt.n!=null?opt.n:ci+1)+'</text>'));
      ty+=36;
    }
    const lh=text(it.label,tx0,ty,w-2*P,fs(19),700,c.text,anc,i);
    if(it.detail)text(it.detail,tx0,ty+lh+8,w-2*P,fs(14.5),400,c.sub,anc,i);
  }
  const mid='ah-'+uid;
  const arrowLine=(x1,y1,x2,y2)=>sh.push('<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+S.muted+'" stroke-width="2" marker-end="url(#'+mid+')"/>');
  const arrowPath=d=>sh.push('<path d="'+d+'" fill="none" stroke="'+S.muted+'" stroke-width="2" marker-end="url(#'+mid+')"/>');
  const curve=(x1,y1,x2,y2,col)=>{const m=(x1+x2)/2;sh.push('<path d="M'+x1+' '+y1+' C'+m+' '+y1+' '+m+' '+y2+' '+x2+' '+y2+'" fill="none" stroke="'+col+'" stroke-width="'+Math.max(T.sw,1.8)+'" stroke-linecap="round"/>')};
  const elbow=(x1,y1,x2,y2,col)=>{const m=(y1+y2)/2;sh.push('<path d="M'+x1+' '+y1+' V'+m+' H'+x2+' V'+y2+'" fill="none" stroke="'+col+'" stroke-width="'+Math.max(T.sw,1.8)+'" stroke-linejoin="round"/>')};

  const items=spec.items.map((it,k)=>Object.assign({},it,{_i:k}));

  /* process */
  function process(top){
    const n=items.length,per=n<=4?n:(n<=6?3:4),gap=60,cw=(W-PAD*2-gap*(per-1))/per;
    const rows=[];for(let k=0;k<n;k+=per)rows.push(items.slice(k,k+per));
    let y=top,idx=0;
    rows.forEach((row,ri)=>{
      const h=Math.max(...row.map(it=>cardH(it,cw,{badge:1})));
      row.forEach((it,k)=>{
        const x=PAD+k*(cw+gap);
        drawCard(x,y,cw,h,it,idx,{badge:'num',n:idx+1});
        if(k<row.length-1)arrowLine(x+cw+8,y+h/2,x+cw+gap-8,y+h/2);
        idx++;
      });
      if(ri<rows.length-1){
        const lx=PAD+(row.length-1)*(cw+gap)+cw/2,fx=PAD+cw/2,y1=y+h+4,y2=y+h+gap-6;
        arrowPath('M'+lx+' '+y1+' V'+(y+h+gap/2)+' H'+fx+' V'+y2);
      }
      y+=h+gap;
    });
    return y-gap;
  }
  /* cycle */
  function cycle(top){
    const n=items.length,nw=220,rx=330,ry=n<=4?165:205;
    const hs=items.map(it=>cardH(it,nw)),mh=Math.max(...hs);
    const cx=W/2,cy=top+ry+mh/2+8;
    sh.push('<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="none" stroke="'+S.muted+'" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>');
    if(n>1)for(let i=0;i<n;i++){
      const am=-Math.PI/2+2*Math.PI*(i+.5)/n,px=cx+rx*Math.cos(am),py=cy+ry*Math.sin(am);
      const deg=Math.atan2(ry*Math.cos(am),-rx*Math.sin(am))*180/Math.PI;
      sh.push('<path d="M-9-7L7 0L-9 7z" transform="translate('+px.toFixed(1)+' '+py.toFixed(1)+') rotate('+deg.toFixed(1)+')" fill="'+S.muted+'"/>');
    }
    items.forEach((it,i)=>{
      const a=-Math.PI/2+2*Math.PI*i/n,x=cx+rx*Math.cos(a),y=cy+ry*Math.sin(a);
      drawCard(x-nw/2,y-hs[i]/2,nw,hs[i],it,i,{center:true});
    });
    return cy+ry+mh/2;
  }
  /* timeline */
  function timeline(top){
    const n=items.length,pad=70,span=W-2*pad,sp=n>1?span/(n-1):0,cw=n>1?clamp(sp*1.9,130,220):260;
    const hs=items.map(it=>cardH(it,cw));
    const up=Math.max(0,...hs.filter((_,i)=>i%2===0)),dn=Math.max(0,...hs.filter((_,i)=>i%2===1));
    const ay=top+up+40;
    sh.push('<line x1="'+(pad-30)+'" y1="'+ay+'" x2="'+(W-pad+30)+'" y2="'+ay+'" stroke="'+S.muted+'" stroke-width="3" stroke-linecap="round"/>');
    items.forEach((it,i)=>{
      const x=n>1?pad+i*sp:W/2,isUp=i%2===0,c=S.col(i);
      const cy=isUp?ay-40-hs[i]:ay+40;
      sh.push('<line x1="'+x+'" y1="'+ay+'" x2="'+x+'" y2="'+(isUp?ay-40:ay+40)+'" stroke="'+c.accent+'" stroke-width="2"/>');
      sh.push(G(i,'<circle cx="'+x+'" cy="'+ay+'" r="9" fill="'+c.accent+'" stroke="'+S.bg+'" stroke-width="3"/>'));
      drawCard(clamp(x-cw/2,10,W-10-cw),cy,cw,hs[i],it,i,{center:true});
    });
    return ay+40+dn;
  }
  /* tree */
  function buildTree(){
    const root={virtual:true,children:[]},st=[{n:root,d:-1}];
    items.forEach(it=>{const nd={it,children:[]};while(st.length&&st[st.length-1].d>=it.level)st.pop();st[st.length-1].n.children.push(nd);st.push({n:nd,d:it.level})});
    return root;
  }
  function tree(top){
    const root=buildTree(),real=root.children.length===1?root.children[0]:root,nw=176,gx=24,gy=62;
    let leaves=0;
    (function lay(nd,d){nd.d=d;if(!nd.children.length){nd.x=leaves++;return}nd.children.forEach(c=>lay(c,d+1));nd.x=(nd.children[0].x+nd.children[nd.children.length-1].x)/2})(real,real.virtual?-1:0);
    W=Math.max(W,leaves*(nw+gx)+PAD*2-gx);
    const off=(W-(leaves*(nw+gx)-gx))/2,rowH={};
    (function m(nd){if(!nd.virtual)rowH[nd.d]=Math.max(rowH[nd.d]||0,cardH(nd.it,nw));nd.children.forEach(m)})(real);
    const rowY={};let y=top;Object.keys(rowH).map(Number).sort((a,b)=>a-b).forEach(d=>{rowY[d]=y;y+=rowH[d]+gy});
    const px=nd=>off+nd.x*(nw+gx)+nw/2;
    (function link(nd){nd.children.forEach(c=>{if(!nd.virtual)elbow(px(nd),rowY[nd.d]+rowH[nd.d],px(c),rowY[c.d],S.col(c.it._i).accent);link(c)})})(real);
    (function draw(nd){if(!nd.virtual)drawCard(px(nd)-nw/2,rowY[nd.d],nw,rowH[nd.d],nd.it,nd.d===0?0:nd.it._i,{center:true});nd.children.forEach(draw)})(real);
    return y-gy;
  }
  /* mindmap */
  function mindmap(top){
    W=1160;const cx=W/2,bw=190,kw=176,cwid=230,center=items[0],br=[];
    items.slice(1).forEach(it=>{if(it.level<=1)br.push({it,kids:[]});else if(br.length)br[br.length-1].kids.push(it)});
    const right=[],left=[];br.forEach((b,k)=>(k%2===0?right:left).push(b));
    const prep=l=>l.reduce((a,b)=>{b.bh=cardH(b.it,bw);b.kh=b.kids.map(k=>cardH(k,kw));const ks=b.kh.reduce((s,v)=>s+v,0)+10*Math.max(0,b.kh.length-1);b.slot=Math.max(b.bh,ks)+24;return a+b.slot},0);
    const hr=prep(right),hl=prep(left),H=Math.max(hr,hl,160),cy=top+H/2,ch=cardH(center,cwid);
    br.forEach((b,k)=>{b.ci=k+1});
    [[right,1,hr],[left,-1,hl]].forEach(([list,dir,total])=>{
      let y0=cy-total/2;
      list.forEach(b=>{
        const by=y0+b.slot/2,c=S.col(b.ci),bx=cx+dir*250;
        curve(cx+dir*cwid/2,cy,bx-dir*bw/2,by,c.accent);
        let ky=by-(b.kh.reduce((s,v)=>s+v,0)+10*Math.max(0,b.kh.length-1))/2;
        const kx=bx+dir*(bw/2+36+kw/2);
        b.kids.forEach((k,j)=>{
          const kcy=ky+b.kh[j]/2;
          curve(bx+dir*bw/2,by,kx-dir*kw/2,kcy,c.accent);
          drawCard(kx-kw/2,ky,kw,b.kh[j],k,b.ci,{center:true});
          ky+=b.kh[j]+10;
        });
        drawCard(bx-bw/2,by-b.bh/2,bw,b.bh,b.it,b.ci,{center:true});
        y0+=b.slot;
      });
    });
    const cc=S.col(0),solidC=Object.assign({},cc,{fill:cc.accent,stroke:cc.accent,text:readable(cc.accent),sub:readable(cc.accent)});
    box(cx-cwid/2,cy-ch/2,cwid,ch,solidC,center._i);
    const l=text(center.label,cx,cy-ch/2+P,cwid-2*P,fs(19),700,solidC.text,'middle',center._i);
    if(center.detail)text(center.detail,cx,cy-ch/2+P+l+8,cwid-2*P,fs(14.5),400,solidC.sub,'middle',center._i);
    return cy+H/2;
  }
  /* comparison */
  function comparison(top){
    const cols=items.slice(0,4).map(it=>({it,pts:(it.detail||'').split(/;|\n|(?<=\.)\s+/).map(s=>s.trim().replace(/\.$/,'')).filter(Boolean)}));
    const k=cols.length,gap=22,cw=(W-PAD*2-gap*(k-1))/k,tw=cw-2*P;
    const hh=Math.max(...cols.map(c=>nlines(c.it.label,tw,fs(20),700)*fs(20)*LH+26));
    const pf=fs(15),bh=Math.max(...cols.map(c=>c.pts.reduce((a,p)=>a+nlines(p,tw-18,pf,400)*pf*LH+9,0)+P*2-9),60);
    cols.forEach((c,j)=>{
      const x=PAD+j*(cw+gap),col=S.col(j),i=c.it._i;
      const hc=Object.assign({},col,{fill:col.accent,stroke:col.accent,text:readable(col.accent)});
      sh.push(G(i,'<path d="M'+x+' '+(top+hh)+' V'+(top+T.radius)+' Q'+x+' '+top+' '+(x+T.radius)+' '+top+' H'+(x+cw-T.radius)+' Q'+(x+cw)+' '+top+' '+(x+cw)+' '+(top+T.radius)+' V'+(top+hh)+' Z" fill="'+hc.fill+'"/>'));
      sh.push(G(i,'<path d="M'+x+' '+(top+hh)+' H'+(x+cw)+' V'+(top+hh+bh-T.radius)+' Q'+(x+cw)+' '+(top+hh+bh)+' '+(x+cw-T.radius)+' '+(top+hh+bh)+' H'+(x+T.radius)+' Q'+x+' '+(top+hh+bh)+' '+x+' '+(top+hh+bh-T.radius)+' Z" fill="'+col.fill+'" '+stroke(col)+'/>'));
      const lh=nlines(c.it.label,tw,fs(20),700)*fs(20)*LH;
      text(c.it.label,x+P,top+(hh-lh)/2,tw,fs(20),700,hc.text,'start',i);
      let y=top+hh+P;
      c.pts.forEach(p=>{
        sh.push(G(i,'<circle cx="'+(x+P+4)+'" cy="'+(y+pf*.6)+'" r="3.5" fill="'+col.accent+'"/>'));
        y+=text(p,x+P+16,y,tw-16,pf,400,col.text,'start',i)+9;
      });
    });
    return top+hh+bh;
  }
  /* funnel and pyramid */
  function layers(top,kind){
    const n=items.length,minH=kind==='funnel'?74:Math.max(64,Math.min(86,360/n)),gap=4,TW=kind==='funnel'?520:440,cx=PAD+TW/2+10;
    const rx=PAD+TW+50,rw=W-rx-PAD,showLabel=kind==='pyramid';
    // Each row grows to fit its description so long text never overlaps the next row.
    const textH=items.map(it=>(showLabel?nlines(it.label,rw,fs(17),700)*fs(17)*LH:0)+(it.detail?(showLabel?6:0)+nlines(it.detail,rw,fs(14.5),400)*fs(14.5)*LH:0));
    const hs=textH.map(h=>Math.max(minH,h+20));
    const H=hs.reduce((a,b)=>a+b,0)+(n-1)*gap;
    const widthAt=y=>kind==='funnel'?TW-(TW-170)*(y/H):TW*(y/H);
    let y0=0;
    items.forEach((it,i)=>{
      const lh=hs[i],y1=y0+lh,w0=widthAt(y0),w1=widthAt(y1);
      const c=S.col(i),yy=top+y0;
      const pts=[[cx-w0/2,yy],[cx+w0/2,yy],[cx+w1/2,yy+lh],[cx-w1/2,yy+lh]];
      sh.push(G(it._i,'<polygon points="'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'" fill="'+c.fill+'" '+stroke(c)+' stroke-linejoin="round"/>'));
      if(kind==='funnel')text(it.label,cx,yy+lh/2-nlines(it.label,Math.min(w0,w1)-30,fs(18),700)*fs(18)*LH/2,Math.min(w0,w1)-30,fs(18),700,c.text,'middle',it._i);
      else{
        const lw=Math.min(w0,w1)-24;
        if(lw>110&&nlines(it.label,lw,fs(17),700)<=2)text(it.label,cx,yy+lh/2-nlines(it.label,lw,fs(17),700)*fs(17)*LH/2,lw,fs(17),700,c.text,'middle',it._i);
      }
      const my=yy+lh/2;
      sh.push('<line x1="'+((w0+w1)/4+cx+6)+'" y1="'+my+'" x2="'+(rx-10)+'" y2="'+my+'" stroke="'+c.accent+'" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round"/>');
      let ty=my-textH[i]/2;
      if(showLabel)ty+=text(it.label,rx,ty,rw,fs(17),700,S.ink,'start',it._i)+6;
      if(it.detail)text(it.detail,rx,ty,rw,fs(14.5),400,showLabel?S.muted:S.ink,'start',it._i);
      y0=y1+gap;
    });
    return top+H;
  }
  /* stats */
  function valueOf(it){
    if(it.value)return it.value;
    const m=(it.label+' '+(it.detail||'')).match(/[$€£]?\d[\d,.]*\s?(?:%|[kKmMbB]\b|x\b|\+)?/);
    return m?m[0].trim():String(it._i+1);
  }
  function stats(top){
    const n=items.length,cols=n<=4?n:3,gap=0,cw=(W-PAD*2)/cols,rows=[];
    for(let k=0;k<n;k+=cols)rows.push(items.slice(k,k+cols));
    let y=top;
    rows.forEach((row,ri)=>{
      const hs=row.map(it=>fs(60)*1.1+10+nlines(it.label,cw-40,fs(18),700)*fs(18)*LH+(it.detail?6+nlines(it.detail,cw-40,fs(14.5),400)*fs(14.5)*LH:0));
      const h=Math.max(...hs)+20;
      row.forEach((it,k)=>{
        const x=PAD+k*cw,c=S.col(it._i);
        if(k>0)sh.push('<line x1="'+x+'" y1="'+(y+8)+'" x2="'+x+'" y2="'+(y+h-8)+'" stroke="'+S.muted+'" stroke-opacity=".35" stroke-width="1.5"/>');
        const cxm=x+cw/2;let ty=y+6;
        text(valueOf(it),cxm,ty,cw-30,fs(58),800,c.accent,'middle',it._i);ty+=fs(58)*1.1+10;
        ty+=text(it.label,cxm,ty,cw-40,fs(18),700,S.ink,'middle',it._i);
        if(it.detail)text(it.detail,cxm,ty+6,cw-40,fs(14.5),400,S.muted,'middle',it._i);
      });
      y+=h;
      if(ri<rows.length-1){sh.push('<line x1="'+PAD+'" y1="'+y+'" x2="'+(W-PAD)+'" y2="'+y+'" stroke="'+S.muted+'" stroke-opacity=".35" stroke-width="1.5"/>');y+=10}
    });
    return y;
  }
  /* cards */
  function cards(top){
    const n=items.length,cols=n<=2?n:(n===4?2:3),gap=22,cw=(W-PAD*2-gap*(cols-1))/cols;
    let y=top;
    for(let k=0;k<n;k+=cols){
      const row=items.slice(k,k+cols),h=Math.max(...row.map(it=>cardH(it,cw,{badge:1})));
      row.forEach((it,j)=>drawCard(PAD+j*(cw+gap),y,cw,h,it,k+j,{badge:'dot'}));
      y+=h+gap;
    }
    return y-gap;
  }
  /* matrix */
  function matrix(top){
    const q=items.slice(0,4),gx=110,gap=16,cw=(W-gx-PAD-gap)/2;
    const h1=Math.max(...q.slice(0,2).map(it=>cardH(it,cw))),h2=Math.max(...q.slice(2).map(it=>cardH(it,cw)),0),mh=Math.max(h1,h2,120);
    q.forEach((it,i)=>drawCard(gx+(i%2)*(cw+gap),top+Math.floor(i/2)*(mh+gap),cw,mh,it,i));
    const gh=(q.length>2?2:1)*mh+gap,ax=spec.axes||[];
    sh.push('<line x1="'+(gx-16)+'" y1="'+(top+gh)+'" x2="'+(gx-16)+'" y2="'+top+'" stroke="'+S.muted+'" stroke-width="2" marker-end="url(#'+mid+')"/>');
    sh.push('<line x1="'+gx+'" y1="'+(top+gh+16)+'" x2="'+(W-PAD)+'" y2="'+(top+gh+16)+'" stroke="'+S.muted+'" stroke-width="2" marker-end="url(#'+mid+')"/>');
    if(ax[1])tx.push('<text transform="translate('+(gx-34)+' '+(top+gh/2)+') rotate(-90)" text-anchor="middle" font-family="'+esc(F)+'" font-size="'+fs(15)+'" font-weight="600" fill="'+S.muted+'">'+esc(ax[1])+'</text>');
    if(ax[0])text(ax[0],gx+(W-PAD-gx)/2,top+gh+28,W-gx-PAD,fs(15),600,S.muted,'middle');
    return top+gh+28+(ax[0]?fs(15)*LH:0);
  }

  let y=PAD;
  if(o.title!==false&&spec.title)y+=text(spec.title,PAD,y,W-PAD*2,fs(30),800,S.ink,'start')+26;
  const fn={process,cycle,timeline,tree,mindmap,comparison,funnel:t=>layers(t,'funnel'),pyramid:t=>layers(t,'pyramid'),stats,cards,matrix}[spec.type]||cards;
  const bottom=items.length?fn(y):y+40;
  const H=Math.ceil(bottom+PAD);
  const defs='<defs><marker id="'+mid+'" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="'+S.muted+'"/></marker>'+
    (T.sketch?'<filter id="rf-'+uid+'" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4.5"/></filter>':'')+'</defs>';
  const bg=o.transparent?'':'<rect width="'+W+'" height="'+H+'" fill="'+S.bg+'"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'">'+defs+bg+
    '<g'+(T.sketch?' filter="url(#rf-'+uid+')"':'')+'>'+sh.join('')+'</g><g>'+tx.join('')+'</g></svg>';
  return{svg,w:W,h:H};
}

/* ---------- spec helpers ---------- */
const TYPES={process:'Process',cycle:'Cycle',timeline:'Timeline',tree:'Hierarchy',mindmap:'Mind map',comparison:'Comparison',funnel:'Funnel',pyramid:'Pyramid',cards:'Cards',stats:'Stats',matrix:'2 x 2'};
const ALT={process:['cards','funnel'],cycle:['process','cards'],timeline:['process','cards'],tree:['mindmap','cards'],mindmap:['tree','cards'],comparison:['cards','matrix'],funnel:['process','pyramid'],pyramid:['funnel','cards'],cards:['process','pyramid'],stats:['cards','process'],matrix:['cards','comparison']};
function fixLevels(spec){
  const it=spec.items;
  if(spec.type==='mindmap'){
    it.forEach((x,k)=>{x.level=k===0?0:clamp(x.level||1,1,2)||1});
  }else if(spec.type==='tree'){
    if(!it.some(x=>x.level>0)&&it.length>1)it.forEach((x,k)=>{x.level=k===0?0:1});
    let prev=-1;it.forEach(x=>{x.level=clamp(x.level||0,0,Math.max(0,prev+1));prev=x.level});
  }
  return spec;
}
function cleanSpec(s){
  if(!s||typeof s!=='object'||!TYPES[s.type])return null;
  let items=Array.isArray(s.items)?s.items:[];
  if(s.type==='comparison'&&Array.isArray(s.columns)&&s.columns.length)
    items=s.columns.map(c=>({label:c.title,detail:(c.points||[]).join('; ')}));
  items=items.map(x=>typeof x==='string'?{label:x}:x).filter(x=>x&&String(x.label||'').trim()).slice(0,12).map(x=>({
    label:String(x.label).slice(0,80),detail:String(x.detail||'').slice(0,400),level:clamp(parseInt(x.level)||0,0,2),value:x.value?String(x.value).slice(0,12):''}));
  if(!items.length)return null;
  return fixLevels({type:s.type,title:String(s.title||'').slice(0,100),items,axes:Array.isArray(s.axes)?s.axes.slice(0,2).map(a=>String(a).slice(0,40)):['','']});
}

/* ---------- local (offline) engine ---------- */
function parseText(src){
  let lines=src.split(/\r?\n/).filter(l=>l.trim());
  const bullet=/^\s*(?:[-*•–]|\d+[.)]|[a-z][.)])\s+/i;
  let title='';
  if(lines.length>1&&!bullet.test(lines[0])&&lines[0].trim().length<=90&&!/[.!?]$/.test(lines[0].trim()))title=lines.shift().trim().replace(/:$/,'');
  let raw;
  if(lines.some(l=>bullet.test(l))||lines.length>=3){
    raw=lines.map(l=>({text:l.replace(bullet,'').trim(),level:Math.min(2,Math.floor(l.match(/^[ \t]*/)[0].replace(/\t/g,'  ').length/2))}));
  }else{
    raw=lines.join(' ').split(/(?<=[.!?])\s+/).map(s=>({text:s.trim(),level:0}));
  }
  const items=raw.filter(r=>r.text).slice(0,10).map(r=>{
    let label,detail='',m=r.text.match(/^(.{2,60}?)\s*(?::|\s[-–—]\s)\s*(.+)$/);
    if(m){label=m[1];detail=m[2]}
    else{
      const w=r.text.split(/\s+/);
      if(w.length<=6)label=r.text;
      else{label=w.slice(0,5).join(' ');detail=w.slice(5).join(' ')}
    }
    return{label:label.replace(/[,;:.]+$/,''),detail:detail.replace(/\s+$/,''),level:r.level,value:''};
  });
  return{title,items};
}
function guessType(src,items){
  const t=src.toLowerCase(),n=items.length;
  if(/\bvs\.?\b|versus|compared (to|with)|pros and cons|\bpros\b.*\bcons\b/.test(t)&&n>=2)return'comparison';
  if(items.some(i=>i.level>0))return'tree';
  const nums=items.filter(i=>/\d/.test(i.label+i.detail)&&/[%$€]|\d{2,}/.test(i.label+i.detail)).length;
  const dates=items.filter(i=>/\b(19|20)\d\d\b|\bq[1-4]\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\bweek \d|\bday \d/i.test(i.label+' '+i.detail)).length;
  if(dates>=Math.max(2,n/2))return'timeline';
  if(nums>=Math.max(2,n*.6))return'stats';
  if(/\bcycle\b|\bloop\b|\brepeat|\bcontinuous|\biterat/.test(t))return'cycle';
  if(/\bfunnel\b|\bconversion\b/.test(t))return'funnel';
  if(/\bstep\b|\bfirst\b|\bthen\b|\bnext\b|\bfinally\b|\bprocess\b|\bworkflow\b|^\s*1[.)]/m.test(t))return'process';
  return n>=3?'process':'cards';
}
function localVariants(src){
  const p=parseText(src);
  if(!p.items.length)return null;
  const primary=guessType(src,p.items);
  return[primary,...ALT[primary]].map(type=>{
    const s=cleanSpec({type,title:p.title,items:p.items.map(x=>Object.assign({},x))});
    return s;
  }).filter(Boolean);
}

  window.Inkline = { TYPES, THEMES, PALETTES, makeStyle, renderSpec, fixLevels, cleanSpec, localVariants, esc, clamp };
})();
