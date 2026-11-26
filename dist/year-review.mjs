import {reviewYears,yearReview} from './year-review-core.mjs?v=8';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-GB');
const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
const chapters=['The big picture','On repeat','First appearances','The rhythm','The places','One last encore'];

export function mountYearReview({getState,getRows,getGlobalYear,onYear,onArchive}){
  const host=document.querySelector('#review-year-page');let year='',step=0,data,signature='';
  host.innerHTML=`<div class="review-story-toolbar"><div><label for="story-year">Choose your year</label><select id="story-year" aria-describedby="story-scope"></select></div><p id="story-scope">A chapter from your own live music history.</p><button class="button subtle" id="story-restart">Replay story</button></div><div id="story-empty" class="story-empty" hidden></div><div id="story-player"><div class="story-progress" role="group" aria-label="Story chapters">${chapters.map((name,i)=>`<button type="button" data-story-step="${i}" aria-label="Chapter ${i+1}: ${name}"><span></span></button>`).join('')}</div><article class="story-card" id="story-card" tabindex="0" aria-label="Year in review story"></article><div class="story-navigation"><button class="button subtle" id="story-previous">Previous</button><p id="story-position" aria-live="polite" aria-atomic="true"></p><button class="button primary" id="story-next">Next chapter</button></div><p class="story-footnote" id="story-footnote"></p></div>`;
  const $=s=>host.querySelector(s),select=$('#story-year');
  select.onchange=()=>{year=select.value;step=0;onYear(year);};
  $('#story-restart').onclick=()=>{step=0;draw();};
  $('#story-previous').onclick=()=>move(-1);
  $('#story-next').onclick=()=>{if(step===chapters.length-1){step=0;draw();}else move(1);};
  host.querySelectorAll('[data-story-step]').forEach(b=>b.onclick=()=>{step=Number(b.dataset.storyStep);draw();});
  $('#story-card').onkeydown=e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}};
  function move(delta){step=Math.max(0,Math.min(chapters.length-1,step+delta));draw();}
  function artistList(items,empty){return items.length?`<div class="story-artists">${items.slice(0,5).map((a,i)=>`<div><span class="story-artist-name">${esc(a.name)}</span><span class="story-artist-count">${fmt(a.count)} ${a.count===1?'performance':'performances'}</span><i style="--bar:${Math.max(3,100*a.count/items[0].count)}%" aria-hidden="true"></i></div>`).join('')}</div>`:`<p class="story-copy">${esc(empty)}</p>`;}
  function draw(){
    if(!data?.total)return;
    const d=data,leader=d.artists[0],venue=d.venues[0],firsts=d.firsts.length;
    const opening=`<div class="story-vinyl" aria-hidden="true"><i>e</i></div><div class="story-year-mark" aria-hidden="true">${esc(year)}</div><div class="story-content"><span class="story-kicker">YOUR YEAR IN LIVE MUSIC</span><h2>${esc(year)}.<br>You were there.</h2><p class="story-copy">A year measured in live music. Here’s how it sounded.</p><div class="story-stat-grid"><div><strong>${fmt(d.total)}</strong><span>artist performances</span></div><div><strong>${fmt(d.artists.length)}</strong><span>unique ${d.artists.length===1?'artist':'artists'}</span></div><div><strong>${fmt(d.venues.length)}</strong><span>known ${d.venues.length===1?'venue':'venues'}</span></div></div></div>`;
    const repeat=`<div class="story-content"><span class="story-kicker">ON REPEAT</span><h2>${leader.count>1?'Some names<br>kept coming back.':'Every name.<br>A moment of its own.'}</h2><p class="story-copy">${leader.count>1?`${fmt(d.repeats.length)} ${d.repeats.length===1?'artist appeared':'artists appeared'} more than once in this selection.`:'Each artist appears once in this selection. Here are a few of the names that made your year.'}</p>${artistList(d.artists,'No artists recorded.')}${d.artists.length>5?`<p class="story-detail">Your five most-seen artists · ties ordered by name</p>`:''}</div>`;
    const discoveries=`<div class="story-content"><span class="story-kicker">FIRST APPEARANCES</span><div class="story-big-number">${fmt(firsts)}</div><h2>${firsts===1?'A new name':'New names'}<br>in your dated archive.</h2><p class="story-copy">${firsts?`${fmt(firsts)} of this year’s artists have their earliest recorded year in ${esc(year)}.`:'All the artists in this selection have an earlier dated appearance in your archive.'}</p><div class="story-name-ribbon">${d.firsts.slice(0,12).map(a=>`<span>${esc(a.name)}</span>`).join('')}</div>${firsts>12?`<p class="story-detail">And ${fmt(firsts-12)} more first recorded this year.</p>`:''}<p class="story-detail">Based on your full dated archive, including entries outside the current filters. This may not be the first time you ever saw them.${d.undated?' Entries without a year cannot establish a first appearance.':''}</p></div>`;
    const busiest=d.busiestMonths.map(i=>monthNames[i]).join(' & '),max=Math.max(...d.months,1);
    const rhythm=`<div class="story-content"><span class="story-kicker">THE RHYTHM OF YOUR YEAR</span><h2>${d.busiestMonths.length===1?`${busiest}.<br>Your loudest month.`:d.busiestMonths.length>1?'More than one<br>high point.':'A year of music.<br>Months still to fill.'}</h2><p class="story-copy">${d.busiestMonths.length>1?`${esc(busiest)} tied with ${fmt(max)} artist performances each.`:d.busiestMonths.length?`${fmt(max)} artist performances recorded in ${busiest}.`:'Add months in the venue and date review to reveal the rhythm of this year.'}</p><div class="story-months" role="img" aria-label="Artist performances by month: ${d.months.map((n,i)=>`${monthNames[i]} ${fmt(n)}`).join(', ')}">${d.months.map((n,i)=>`<div class="story-month ${d.busiestMonths.includes(i)?'peak':''}"><span>${n?fmt(n):'–'}</span><div class="story-month-track"><i style="height:${100*n/max}%"></i></div><b>${monthNames[i].slice(0,3)}</b></div>`).join('')}</div>${d.unknownMonth?`<p class="story-detail">${fmt(d.unknownMonth)} performances have no known month and are not placed on this chart.</p>`:''}</div>`;
    const places=`<div class="story-content"><span class="story-kicker">THE PLACES THAT HELD THE MUSIC</span><h2>${venue?'Your familiar<br>surroundings.':'The music is here.<br>The places will follow.'}</h2><p class="story-copy">${venue?`${fmt(d.venues.length)} known ${d.venues.length===1?'venue':'venues'}${d.cities.length?` across ${fmt(d.cities.length)} recorded ${d.cities.length===1?'city':'cities'}`:''} in this selection.`:'Venue names haven’t been added to this selection yet. You can clarify them in the gig archive.'}</p><div class="story-places">${d.venues.slice(0,3).map((v,i)=>`<div class="story-place"><span class="story-place-icon" aria-hidden="true">${i===0?'✦':'⌖'}</span><div><h3>${esc(v.name)}</h3><p>${esc(v.city||'City not supplied')}</p></div><strong>${fmt(v.count)}<small>${v.count===1?'performance':'performances'}</small></strong></div>`).join('')}</div><p class="story-detail">Venue totals count artist performances, including multiple artists at a festival. Unknown venues are omitted.</p></div>`;
    const ending=`<div class="story-content story-finale"><span class="story-kicker">ONE LAST ENCORE · ${esc(year)}</span><h2>Your year.<br>Your lineup.</h2><div class="story-lineup">${d.artists.slice(0,20).map((a,i)=>`<span class="${i===0?'headliner':i<3?'support':''}">${esc(a.name)}</span>`).join('')}</div>${d.artists.length>20?`<p class="story-detail">Plus ${fmt(d.artists.length-20)} more artists.</p>`:''}<div class="story-final-stats">${fmt(d.total)} performances <span>·</span> ${fmt(d.artists.length)} artists <span>·</span> ${esc(year)}</div><button class="button story-archive" id="story-view-archive">Explore these performances</button></div>`;
    const card=$('#story-card');card.className=`story-card story-chapter-${step}`;card.innerHTML=[opening,repeat,discoveries,rhythm,places,ending][step];
    const archive=$('#story-view-archive');if(archive)archive.onclick=()=>onArchive(year);
    host.querySelectorAll('[data-story-step]').forEach((b,i)=>{b.classList.toggle('complete',i<=step);if(i===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
    $('#story-position').textContent=`${step+1} of ${chapters.length} · ${chapters[step]}`;
    $('#story-previous').disabled=step===0;$('#story-next').textContent=step===chapters.length-1?'Replay story':'Next chapter';
  }
  return {
    get year(){return year;},
    reset(){year='';signature='';step=0;},
    render(){
      const state=getState(),years=reviewYears(state.rows),requested=getGlobalYear();
      const next=years.includes(requested)?requested:years.includes(year)?year:years.includes(state.preferences?.storyYear)?state.preferences.storyYear:years[0]||'';
      const nextData=yearReview(state.rows,getRows(next),next),nextSignature=JSON.stringify([next,nextData]);
      if(nextSignature!==signature){step=0;signature=nextSignature;}year=next;data=nextData;
      select.innerHTML=years.map(y=>`<option value="${y}">${y}</option>`).join('');select.value=year;select.disabled=!years.length;
      $('#story-player').hidden=!data.total;$('#story-empty').hidden=!!data.total;$('#story-restart').disabled=!data.total;
      $('#story-empty').innerHTML=years.length?'<h2>No performances in this selection.</h2><p>Choose another year or reset the genre, city, venue and repeat filters above.</p>':'<h2>Your story needs a year.</h2><p>Import your gigs or add missing years in the venue and date review to begin.</p>';
      $('#story-scope').textContent=`${state.demo?'Illustrative demo · ':''}A story for ${year||'your archive'}. Genre, city, venue and repeat filters apply.`;
      $('#story-footnote').textContent=`Built from your recorded artist performances.${data.undated?` ${fmt(data.undated)} performances without a valid year are left out of year stories.`:''}${state.demo?' You are exploring demo data.':''}`;
      draw();
    }
  };
}
