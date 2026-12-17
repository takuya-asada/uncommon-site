(() => {
  const film = document.querySelector('.fiber-film');
  if(!film) return;
  const header = document.querySelector('.site-header');
  // The navigation returns to its usual light palette as the film leaves the viewport.
  new IntersectionObserver(([entry])=>{
    header.classList.toggle('past-film',!entry.isIntersecting);
  },{rootMargin:'-76px 0px 0px'}).observe(document.getElementById('top'));
  const movie = film.querySelector('#fiber-movie');
  const air = film.querySelector('#fiber-breeze');
  const stage = film.querySelector('.film-square');
  const btn = film.querySelector('#fiber-toggle');
  const replay = film.querySelector('#fiber-replay');
  const still = film.querySelector('img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 900px)');
  const endFrame='/assets/linen-end.webp';
  const canMP4 = movie.canPlayType('video/mp4; codecs="avc1.640028"');
  const unavailable=new Set();
  let visible=false, stopped=false, manual=false, current=movie;

  function control(state){
    btn.dataset.state=state;
    btn.querySelector('span').textContent=({play:'再生',pause:'一時停止',resume:'続きから'})[state];
  }
  function allowed(){
    return visible && !document.hidden && !stopped && (manual || !reduced.matches);
  }
  function loadClip(clip,webm=!canMP4){
    const name=clip===movie?'linen-pullback':'linen-air';
    clip.preload='auto';
    clip.src='/assets/'+name+(webm?'.webm':small.matches?'-small.mp4':'.mp4');
  }

  // Scroll imparts a short gust and a slower, directional tilt. Keep the
  // pullback's timeline untouched. Let the native video loop run at idle.
  let raf=0,lastTime=0,drift=0,lean=0,wind=0;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function settle(reset=false){
    cancelAnimationFrame(raf);
    raf=lastTime=wind=lean=0;
    if(air.playbackRate!==1)air.playbackRate=1;
    if(reset){drift=0;stage.style.removeProperty('transform');}
  }
  function move(time){
    raf=0;
    if(!allowed() || reduced.matches || current.paused)return;
    const dt=lastTime?clamp((time-lastTime)/1000,.001,.05):1/60;
    lastTime=time;
    const target=clamp(scrollY/Math.max(320,innerHeight),0,1.3);
    const delta=target-drift;
    drift+=delta*(1-Math.exp(-dt*6.5));
    lean+=(clamp(delta*4,-1,1)-lean)*(1-Math.exp(-dt*5.2));
    wind+=(Math.min(1,Math.abs(delta)*6)-wind)*(1-Math.exp(-dt*4.2));
    const resting=Math.abs(delta)<.0005 && Math.abs(lean)<.002 && wind<.002;
    if(resting){drift=target;lean=wind=lastTime=0;}
    const y=drift*7+lean*2.4;
    const tilt=lean*5.5+drift*1.6;
    stage.style.transform=y||tilt?
      `perspective(1100px) translate3d(0,${y.toFixed(3)}%,0) rotateX(${tilt.toFixed(2)}deg) rotateZ(${(-lean*2.3-drift*.65).toFixed(2)}deg)`:'';
    if(current===air){
      const rate=1+Math.round(wind*12)/20;
      if(Math.abs(rate-air.playbackRate)>.02)air.playbackRate=rate;
    }
    if(!resting)raf=requestAnimationFrame(move);
  }
  function follow(){
    if(!raf && allowed() && !reduced.matches && !current.paused)raf=requestAnimationFrame(move);
  }
  window.addEventListener('scroll',follow,{passive:true});
  window.addEventListener('resize',follow);

  function sync(){
    if(!allowed()){
      current.pause();
      settle();
      return;
    }
    if(unavailable.has(current))return;
    if(!current.getAttribute('src'))loadClip(current);
    if(!current.paused)return;
    const requested=current;
    requested.play()?.catch(err=>{
      if(err.name==='AbortError' || current!==requested || requested.error)return;
      stopped=true;
      control('play');
      if(!film.dataset.shot)still.src=endFrame;
    });
  }
  function start(manualStart){
    movie.pause();
    air.pause();
    if(movie.readyState)movie.currentTime=0;
    if(air.readyState)air.currentTime=0;
    settle(true);
    delete film.dataset.shot;
    replay.hidden=true;
    manual=manualStart;
    stopped=false;
    current=unavailable.has(movie)?air:movie;
    btn.hidden=unavailable.has(current);
    still.src=current===air || (reduced.matches&&!manual)?endFrame:'/assets/linen-start.webp';
    control('play');
    sync();
  }
  for(const clip of [movie,air]){
    clip.defaultMuted=clip.muted=true;
    clip.addEventListener('playing',()=>{
      if(clip!==current || !allowed()){clip.pause();return;}
      film.dataset.shot=clip===movie?'intro':'air';
      if(!still.src.endsWith(endFrame))still.src=endFrame;
      control('pause');
      follow();
    });
    clip.addEventListener('pause',()=>{
      if(clip===current && !clip.ended)control(clip.currentTime>.02?'resume':'play');
    });
    clip.addEventListener('error',()=>{
      if(!clip.src.endsWith('.webm') && clip.canPlayType('video/webm')){
        loadClip(clip,true);
        if(clip===current)sync();
        return;
      }
      unavailable.add(clip);
      if(clip!==current)return;
      if(clip===movie && !unavailable.has(air)){
        current=air;
        still.src=endFrame;
        delete film.dataset.shot;
        sync();
      }else{
        stopped=true;
        settle();
        still.src=endFrame;
        delete film.dataset.shot;
        btn.hidden=true;
        replay.hidden=unavailable.has(movie);
      }
    });
  }
  // Start fetching the second clip only once the opening has begun. Leave
  // the actual final frame on screen until the matching breeze frame plays.
  movie.addEventListener('timeupdate',()=>{
    if(movie.currentTime>=2 && current===movie && allowed() && !air.getAttribute('src'))loadClip(air);
  });
  movie.addEventListener('ended',()=>{
    if(current!==movie)return;
    replay.hidden=false;
    current=air;
    if(unavailable.has(air)){
      stopped=true;btn.hidden=true;settle();
      return;
    }
    control('play');
    sync();
  });
  btn.addEventListener('click',()=>{
    if(!current.paused){
      stopped=true;
      sync();
      return;
    }
    manual=visible=true;stopped=false;
    sync();
  });
  replay.addEventListener('click',()=>{
    visible=true;
    start(true);
    btn.focus({preventScroll:true});
  });
  reduced.addEventListener('change',()=>start(false));
  document.addEventListener('visibilitychange',sync);
  // On short screens wait for the subject to come into view before the
  // first pullback. Once playing, keep the scroll response to the edge.
  const startRatio=.55, continueRatio=.10;
  new IntersectionObserver(([entry])=>{
    const threshold=manual || film.dataset.shot ? continueRatio : startRatio;
    visible=entry.isIntersecting && entry.intersectionRatio>=threshold;
    sync();
  },{threshold:[0,continueRatio,startRatio]}).observe(film);
  start(false);
  const strands=document.querySelector('.strand-field');
  const services=Array.from(document.querySelectorAll('.practices details'));
  function focusStrand(){strands.dataset.pick=String(1+services.findIndex(d=>d.open));}
  services.forEach(item=>item.addEventListener('toggle',focusStrand));
  focusStrand();
})();
