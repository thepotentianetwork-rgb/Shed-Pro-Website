/* designer-addon.js — SP-44 UPSELL / ADD-ON MODE (?crm_addon=<order id>).
 *
 * Opened from the CRM's "Upsell add-ons" button on a sold order. The
 * order's saved shed is loaded and LOCKED: style, size, foundation, roof,
 * siding and colours can't change, and nothing already on the shed can be
 * removed. Staff only switch add-ons on (interior finish, finished floor and
 * baseboard, electrical, windows, shelves, lights, flat add-ons...).
 *
 * The bar at the bottom shows what has been added and what it costs: the
 * worker prices original + add-ons and the original alone with today's
 * rules and returns only the difference (POST /admin/submissions/:id/addon
 * with dry_run). "Save add-on quote" makes a NEW quote in the CRM linked to
 * the order; the order itself is never changed. The person saving it is
 * recorded for the 5% upsell commission.
 *
 * Loaded by designer-boot.js only when crm_addon is in the URL, so the
 * customer-facing designer never downloads it.
 */
(function(){
  var ID = (function(){ try { var v=new URLSearchParams(location.search).get('crm_addon'); return /^\d{1,9}$/.test(v||'') ? v : ''; } catch(e){ return ''; } })();
  if(!ID) return;
  var EDITOR = (function(){ try { return (new URLSearchParams(location.search).get('crm_editor')||'').slice(0,80); } catch(e){ return ''; } })();
  var QUOTE_PAGE = 'https://www.potentianetwork.com/quote.html?id=';
  var LOCKED_STEPS = ['Start your design','Pick your size','Foundation','Roof','Siding & color'];

  /* Same rule as worker/upsell.js addonConfigViolations — the worker checks
     again on save; this copy only keeps the screen honest while editing. */
  var SCALAR = ['elec','intFinish','floor','floorColor','floorBase','loft','loftSide','intColor'];
  var LISTS = ['windows','doors','vents','shelves','porchLights','sprinklers'];
  var OFF = { elec:'none', intFinish:'none', floor:'none', loft:'none' };
  var IGNORE = ['paint','colorNames','doorColor','use','addonsParked','ventsParked'];
  function st(v){
    if(Array.isArray(v)) return '['+v.map(st).join(',')+']';
    if(v && typeof v==='object') return '{'+Object.keys(v).sort().filter(function(k){return v[k]!==undefined;}).map(function(k){return JSON.stringify(k)+':'+st(v[k]);}).join(',')+'}';
    return JSON.stringify(v==null?null:String(v));
  }
  function off(f,v){ return v==null||v===''||v===false||(OFF[f]!=null&&v===OFF[f]); }
  function violations(o,n){
    var out=[], keys={};
    Object.keys(o).concat(SCALAR,LISTS,['addons']).forEach(function(k){ keys[k]=1; });
    Object.keys(keys).forEach(function(k){
      if(IGNORE.indexOf(k)>-1) return;
      var a=o[k], b=n[k];
      if(SCALAR.indexOf(k)>-1){ if(!off(k,a)&&off(k,b)) out.push(k+' removed'); return; }
      if(LISTS.indexOf(k)>-1){
        var have=(Array.isArray(b)?b:[]).map(st);
        (Array.isArray(a)?a:[]).some(function(it){ var i=have.indexOf(st(it)); if(i<0){ out.push(k+' changed or removed'); return true; } have.splice(i,1); return false; });
        return;
      }
      if(k==='addons'){ var ao=a||{}, bo=b||{}; Object.keys(ao).forEach(function(x){ if(ao[x]&&ao[x]!=='none'&&st(ao[x])!==st(bo[x])) out.push('addons.'+x+' removed'); }); return; }
      if(st(a)!==st(b)) out.push(k+' is locked');
    });
    return out;
  }

  var NAMES={ w:'width', l:'length', h:'wall height', style:'style', pitch:'roof pitch', siding:'siding', sidingColor:'siding colour', trimColor:'trim colour', roofColor:'roof colour', roofType:'roof', ovh:'overhang', ovType:'overhang', foundation:'foundation', loft:'loft', elec:'electrical', intFinish:'interior finish', floor:'flooring', windows:'a window', doors:'a door', vents:'a vent', shelves:'a shelf', porchLights:'a light' };
  function nice(t){ var m=/^(\S+?)(\.\S+)? (.*)$/.exec(t)||[]; var n=NAMES[m[1]]||m[1]||t; return /removed/.test(t) ? n+' removed' : n; }
  var base=null, lastGood=null, reverting=false, dryTimer=null, lastDry=null, saving=false;
  var money=function(n){ return '$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:0}); };
  var money2=function(n){ return '$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); };

  function css(){
    var s=document.createElement('style');
    s.textContent=
      'body.sp-addon .wstep.sp-locked{position:relative;opacity:.42;pointer-events:none;filter:grayscale(.6)}'+
      'body.sp-addon .wstep.sp-locked::before{content:"Locked \\2014 part of the original order";position:absolute;top:6px;right:8px;z-index:3;font:600 10px system-ui;letter-spacing:.08em;text-transform:uppercase;background:#f5a524;color:#111;padding:3px 7px;border-radius:5px;opacity:1}'+
      '#spAddonBar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:10000;width:min(760px,calc(100vw - 20px));background:rgba(12,22,18,.96);color:#eef;border:1px solid rgba(111,207,151,.55);border-radius:14px;padding:10px 14px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45)}'+
      '#spAddonBar .t{font:600 10px system-ui;letter-spacing:.12em;text-transform:uppercase;color:#6fcf97}'+
      '#spAddonBar .row{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}'+
      '#spAddonBar .ln{color:#cfd8dc;font-size:12px;margin-top:3px}'+
      '#spAddonBar .tot{font-weight:700;font-size:16px;color:#fff}'+
      '#spAddonBar .cm{font-size:11px;color:#9fb3a8}'+
      '#spAddonBar button{padding:8px 14px;border-radius:9px;border:0;background:#6fcf97;color:#0b1a12;font-weight:700;cursor:pointer}'+
      '#spAddonBar button[disabled]{opacity:.5;cursor:default}'+
      '#spAddonBar .msg{font-size:12px;margin-top:4px}'+
      '#spAddonBar a{color:#9bdcff}'+
      /* No regular quote request from here: the add-on is saved from the bar. */
      'body.sp-addon #hdrQuoteBtn,body.sp-addon button.cta[onclick="openQ()"]{display:none!important}';
    document.head.appendChild(s);
  }
  function bar(){
    var b=document.getElementById('spAddonBar'); if(b) return b;
    b=document.createElement('div'); b.id='spAddonBar';
    b.innerHTML='<div class="row"><div><div class="t">Add-on mode \u00b7 order #'+ID+' \u00b7 original shed locked</div>'+
      '<div class="ln" id="spAddonLines">Loading the order\u2026</div></div>'+
      '<div style="text-align:right"><div class="tot" id="spAddonTotal">+$0</div><div class="cm" id="spAddonComm">before tax</div></div>'+
      '<button type="button" id="spAddonSave" disabled>Save add-on quote</button></div>'+
      '<div class="msg" id="spAddonMsg"></div>';
    document.body.appendChild(b);
    document.getElementById('spAddonSave').addEventListener('click', save);
    return b;
  }
  function msg(t,c){ var m=document.getElementById('spAddonMsg'); if(m){ m.innerHTML=t; m.style.color=c||'#cfd8dc'; } }
  function markLocked(){
    if(typeof WIZ_STEPS==='undefined') return;
    document.querySelectorAll('.wstep').forEach(function(el){
      var i=Number(el.getAttribute('data-step')); var stp=WIZ_STEPS[i];
      el.classList.toggle('sp-locked', !!(stp && LOCKED_STEPS.indexOf(stp.title)>-1));
    });
  }
  function auth(){ return { 'Content-Type':'application/json', 'Authorization':'Bearer '+shedAdminToken }; }

  function start(){
    bar(); css(); document.body.classList.add('sp-addon'); markLocked();
    ensureShedAdmin(function(){
      fetch(ADMIN_API+'/admin/submissions/'+ID,{headers:auth()})
        .then(function(r){ if(r.status===401){ sessionStorage.removeItem('shed_admin_token'); shedAdminToken=null; throw new Error('Staff login expired \u2014 reload to sign in again.'); } return r.json(); })
        .then(function(j){
          var d={}; try{ d=JSON.parse(j.submission.details)||{}; }catch(e){}
          if(d.upsellAddon) throw new Error('Order #'+ID+' is already an add-on quote. Open the original order to upsell.');
          if(!d.config) throw new Error('Order #'+ID+' has no saved design.');
          applyDesignConfig(d.config);
          if(typeof syncControlsFromState==='function') syncControlsFromState();
          if(typeof updateSum==='function') updateSum();
          base=getDesignConfig(); lastGood=JSON.parse(JSON.stringify(base));
          wrap();
          if(typeof wizGoTo==='function') wizGoTo('Interior');
          markLocked();
          /* Flooring stays hidden until supplier pricing is in (FLOORING_LIVE). */
          var floorOn=(typeof flooringVisible==='function') && flooringVisible();
          document.getElementById('spAddonLines').textContent='Nothing added yet. Turn on interior finish, '+(floorOn?'flooring, ':'')+'electrical, shelves, windows or add-ons.';
        })
        .catch(function(e){ msg(e.message||'Could not load the order.','#ff8a80'); });
    });
  }
  /* Every change on this page goes through refreshPrice() (from updateSum),
     so the lock and the running add-on total hang off it. */
  function wrap(){
    var orig=window.refreshPrice;
    window.refreshPrice=function(){
      if(base && !reverting){
        var cfg=getDesignConfig(), v=violations(base,cfg);
        if(v.length){
          reverting=true;
          try{ applyDesignConfig(lastGood); if(typeof syncControlsFromState==='function') syncControlsFromState(); if(typeof updateSum==='function') updateSum(); }
          finally{ reverting=false; }
          msg('\u26a0 Undone: that would change the original order ('+v.map(nice).join(', ')+'). In add-on mode the sold shed stays as it is.','#f5a524');
          return;
        }
        lastGood=JSON.parse(JSON.stringify(cfg));
        clearTimeout(dryTimer); dryTimer=setTimeout(dry,500);
      }
      return orig.apply(this, arguments);
    };
    var origRender=window.wizRender;
    if(typeof origRender==='function') window.wizRender=function(){ var r=origRender.apply(this,arguments); markLocked(); return r; };
  }
  function body(extra){
    var b={ config:getDesignConfig() }; if(EDITOR) b.created_by=EDITOR;
    for(var k in extra) b[k]=extra[k];
    return JSON.stringify(b);
  }
  function show(j){
    var a=j.addon||{}, c=j.commission||{};
    document.getElementById('spAddonLines').textContent=(a.lines||[]).map(function(l){ return l.name+' '+money(l.amt*(1+(a.uplift||0))); }).join(' \u00b7 ')||'Nothing added yet.';
    document.getElementById('spAddonTotal').textContent='+'+money(a.total);
    document.getElementById('spAddonComm').textContent='before tax \u00b7 5% upsell commission '+money2(c.amount)+' (pending until won)';
    document.getElementById('spAddonSave').disabled=!(a.total>0);
  }
  function dry(){
    var b=body({ dry_run:true }); if(b===lastDry) return; lastDry=b;
    fetch(ADMIN_API+'/admin/submissions/'+ID+'/addon',{ method:'POST', headers:auth(), body:b })
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(res){
        if(res.ok){ show(res.j); msg(''); return; }
        document.getElementById('spAddonSave').disabled=true;
        if(res.j && res.j.code==='nothing_added'){ document.getElementById('spAddonLines').textContent='Nothing added yet.'; document.getElementById('spAddonTotal').textContent='+$0'; document.getElementById('spAddonComm').textContent='before tax'; msg(''); return; }
        msg((res.j&&res.j.error)||'Could not price the add-ons.','#ff8a80');
      }).catch(function(){ msg('Could not reach the server.','#ff8a80'); });
  }
  function save(){
    if(saving) return;
    var t=document.getElementById('spAddonTotal').textContent;
    if(!window.confirm('Create a separate add-on quote for order #'+ID+'?\n\nAdd-ons: '+t+' before tax. The original order, its quote and its invoices are not changed.')) return;
    saving=true; var btn=document.getElementById('spAddonSave'); btn.disabled=true; btn.textContent='Saving\u2026';
    var link=(typeof saveDesignAndGetLink==='function') ? saveDesignAndGetLink(null).catch(function(){ return null; }) : Promise.resolve(null);
    link.then(function(l){
      var renders=null; try{ renders=(typeof captureRenders==='function')?captureRenders():null; }catch(e){}
      return fetch(ADMIN_API+'/admin/submissions/'+ID+'/addon',{ method:'POST', headers:auth(), body:body({ permalink:l, renders:renders }) });
    }).then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(res){
        if(!res.ok) throw new Error((res.j&&res.j.error)||'Could not save');
        btn.textContent='Saved \u2713';
        msg('Add-on quote #'+res.j.id+' created ('+money(res.j.addon.total)+' before tax, 50% deposit). <a href="'+QUOTE_PAGE+res.j.id+'" target="_blank" rel="noopener">Open the add-on quote \u2197</a>','#6fcf97');
      })
      .catch(function(e){ saving=false; btn.disabled=false; btn.textContent='Save add-on quote'; msg(e.message,'#ff8a80'); });
  }
  if(document.readyState==='complete') setTimeout(start,1200); else window.addEventListener('load',function(){ setTimeout(start,1200); });
})();
