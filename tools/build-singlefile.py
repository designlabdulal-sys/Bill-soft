#!/usr/bin/env python3
"""Build a single self-contained DesignLab-App-Preview.html (all CSS/JS inlined).
Used for sandboxed file previews where only a single HTML file is rendered.
The real deployments (web server / Windows / Android) use the multi-file app unchanged.
An in-memory IndexedDB shim is included ONLY in this preview bundle."""
import os
root = os.path.join(os.path.dirname(__file__), '..')
out = os.path.join(root, '..', 'DesignLab-App-Preview.html')
css = open(os.path.join(root, 'css/app.css'), encoding='utf-8').read()
shim = r"""<script>
/* IndexedDB in-memory shim — ONLY for sandboxed single-file preview.
   The real application (server / Windows / Android) uses genuine IndexedDB. */
(function(){
  function clone(o){ return (o===undefined||o===null)?o:JSON.parse(JSON.stringify(o)); }
  var DBs={};
  function DBApi(db){
    return {
      objectStoreNames:{ contains:function(n){ return !!db.data[n]; } },
      createObjectStore:function(n,opts){ db.data[n]={keyPath:(opts&&opts.keyPath)||'id', map:new Map()}; return {}; },
      transaction:function(storeName,mode){
        var tx={ _pending:0, _done:false, oncomplete:null, onerror:null };
        function scheduleComplete(){ setTimeout(function(){ if(tx._pending<=0 && !tx._done){ tx._done=true; if(tx.oncomplete) tx.oncomplete(); } },8); }
        var storeApi={
          _fire:function(result){ var r={result:result}; tx._pending++; setTimeout(function(){ tx._pending--; try{ if(r.onsuccess) r.onsuccess({target:r}); }catch(e){} scheduleComplete(); },0); return r; },
          get:function(id){ var s=db.data[storeName]; return this._fire(s&&s.map.has(id)?clone(s.map.get(id)):undefined); },
          getAll:function(){ var s=db.data[storeName]; var arr=s?Array.from(s.map.values()).map(clone):[]; return this._fire(arr); },
          put:function(rec){ var s=db.data[storeName]; var k=rec[s.keyPath]; s.map.set(k,clone(rec)); return this._fire(k); },
          delete:function(id){ var s=db.data[storeName]; if(s) s.map.delete(id); return this._fire(undefined); },
          clear:function(){ var s=db.data[storeName]; if(s) s.map.clear(); return this._fire(undefined); }
        };
        tx.objectStore=function(){ return storeApi; };
        return tx;
      }
    };
  }
  window.indexedDB={
    open:function(name,version){
      var r={result:null,error:null,onsuccess:null,onerror:null,onupgradeneeded:null};
      setTimeout(function(){
        var isNew=!DBs[name];
        if(isNew) DBs[name]={data:{}};
        r.result=DBApi(DBs[name]);
        try{
          if(isNew && r.onupgradeneeded) r.onupgradeneeded({target:r});
          if(r.onsuccess) r.onsuccess({target:r});
        }catch(e){ if(r.onerror) r.onerror({target:r}); }
      },0);
      return r;
    },
    deleteDatabase:function(name){ delete DBs[name]; var r={result:null}; setTimeout(function(){ if(r.onsuccess) r.onsuccess({target:r}); },0); return r; }
  };
})();
</script>"""
order = ['js/utils.js','js/i18n.js','js/db.js','js/drive.js','js/vendor/qrcode.min.js',
 'js/views/dashboard.js','js/views/billing.js','js/views/customers.js','js/views/products.js',
 'js/views/payments.js','js/views/jobs.js','js/views/deliveries.js','js/views/accounts.js',
 'js/views/inventory.js','js/views/employees.js','js/views/reports.js','js/views/comms.js',
 'js/views/settings.js','js/app.js']
scripts = []
for f in order:
    code = open(os.path.join(root, f), encoding='utf-8').read().replace('</script', '<\\/script')
    scripts.append('<script>\n/* ===== ' + f + ' ===== */\n' + code + '\n</script>')
html = """<!DOCTYPE html>
<html lang="bn" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>Design Lab</title>
<meta name="theme-color" content="#0f766e">
<style>
""" + css + """
</style>
</head>
<body>
<div id="app"></div>
<div id="modalRoot"></div>
<div id="toastRoot" aria-live="polite"></div>
<div id="printArea"></div>
""" + shim + "\n" + "\n".join(scripts) + """
</body>
</html>"""
open(out, 'w', encoding='utf-8').write(html)
print('built:', out, len(html)//1024, 'KB')
