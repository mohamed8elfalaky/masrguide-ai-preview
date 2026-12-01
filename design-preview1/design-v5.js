/* Design V5 preview overlay: additive only. Adds (1) an AI trip-planner button in the Home hero,
   (2) a tab bar (Plan / Map / Edit) on a trip's day, map and edit pages. Reuses existing routes. No new data. */
(function(){
  var AR = (document.documentElement.lang||'ar').indexOf('ar')===0;
  function addHero(){
    if(!/^#\/(home)?$|^#?$/.test(location.hash||'')) return;
    if(document.getElementById('v5-ai-cta')) return;
    var h = document.querySelector('.hero-inner')||document.querySelector('.hero');
    if(!h) return;
    var b = document.createElement('a'); b.id='v5-ai-cta'; b.href='#/planner';
    b.textContent = AR ? '✨ خطّط رحلتك بالذكاء الاصطناعي' : '✨ Plan your trip with AI';
    b.className='v5-cta'; h.appendChild(b);
  }
  function addTabs(){
    var m = (location.hash||'').match(/^#\/trip\/([^\/]+)\/(day|map|edit)(?:\/(\d+))?/);
    var old = document.getElementById('v5-tabs');
    if(!m){ if(old) old.remove(); return; }
    var id=m[1], cur=m[2], day=m[3]||'1';
    if(old && old.getAttribute('data-k')===id+cur+day) return;
    if(old) old.remove();
    var v = document.getElementById('view'); if(!v) return;
    var tabs=[['day','#/trip/'+id+'/day/'+day, AR?'الخطة':'Plan'],['map','#/trip/'+id+'/map/'+day, AR?'الخريطة':'Map'],['edit','#/trip/'+id+'/edit', AR?'تعديل':'Edit']];
    var n=document.createElement('nav'); n.id='v5-tabs'; n.setAttribute('data-k',id+cur+day); n.setAttribute('role','tablist');
    n.innerHTML=tabs.map(function(t){return '<a role="tab" aria-selected="'+(t[0]===cur)+'" class="'+(t[0]===cur?'on':'')+'" href="'+t[1]+'">'+t[2]+'</a>'}).join('');
    v.insertBefore(n, v.firstChild);
  }
  function run(){ try{addHero();addTabs();}catch(e){} }
  window.addEventListener('hashchange',function(){setTimeout(run,60)});
  new MutationObserver(function(){ run(); }).observe(document.body,{childList:true,subtree:true});
  run();
})();
