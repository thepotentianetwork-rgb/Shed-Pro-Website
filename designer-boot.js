/* designer-boot.js: yield a paint frame after the shell + review bubble are
   in the DOM, then load the 1.2MB engine and its hooks. Without this yield,
   compiling designer-app.js on the same turn would keep the first popup
   invisible until the engine finished. Script order is unchanged: app, then
   upgrade, paint-codes, realism. __SP_WAIT_HOOKS holds first init() until
   those wrappers are in place so the first 3D frame matches the live look. */
(function(){
  var hooksReady;
  window.__SP_WAIT_HOOKS = new Promise(function(resolve){ hooksReady = resolve; });
  function load(src){
    return new Promise(function(resolve, reject){
      var s=document.createElement('script');
      s.src=src;
      s.onload=resolve;
      s.onerror=function(){ reject(new Error('failed to load '+src)); };
      document.head.appendChild(s);
    });
  }
  function afterPaint(fn){
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){ setTimeout(fn, 0); });
    });
  }
  afterPaint(function(){
    load('designer-app.js')
      .then(function(){ return load('designer-upgrade.js'); })
      .then(function(){ return load('paint-codes.js'); })
      .then(function(){ return load('designer-realism.js'); })
      /* SP-44: staff add-on mode, only when the CRM's Upsell link asked for it. */
      .then(function(){ return /[?&]crm_addon=\d/.test(location.search) ? load('designer-addon.js') : null; })
      .then(function(){ hooksReady(); })
      .catch(function(err){
        if(typeof console!=='undefined') console.error(err);
        hooksReady();
      });
  });
})();
