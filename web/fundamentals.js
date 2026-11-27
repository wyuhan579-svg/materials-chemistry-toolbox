"use strict";

const fundamentalsKey = new URLSearchParams(location.search).get("lab");
const fundamentalsPage = Object.hasOwn(fundamentalsPages, fundamentalsKey) ? fundamentalsPages[fundamentalsKey] : fundamentalsPages.nucleation;
const fundamentalsTabs = pId("fundamentals-tabs"), fundamentalsPanels = pId("fundamentals-panels");
document.title = fundamentalsPage.title + " · 材料化学工具箱";
pWrite("fundamentals-title", fundamentalsPage.title);
pId("fundamentals-annealing-data").hidden=fundamentalsKey!=="annealing";
fundamentalsTabs.innerHTML = fundamentalsPage.topics.map((item,i)=>`<button type="button" role="tab"
  id="fundamentals-tab-${i}" aria-controls="fundamentals-panel-${i}">${item.title}</button>`).join("");
fundamentalsPanels.innerHTML = fundamentalsPage.topics.map((item,i)=>`<section class="practice-card" role="tabpanel"
  id="fundamentals-panel-${i}" aria-labelledby="fundamentals-tab-${i}" hidden>
  <p class="practice-note">${item.intro}</p>
  <div class="fundamentals-fields">${item.inputs.map(([name,label,min,max,step,value, ,choices])=>
    choices?`<label>${label}<select name="${name}">${choices.map((text,index)=>`<option value="${index}"${index===value?" selected":""}>${text}</option>`).join("")}</select></label>`:
    `<label>${label}<output data-output="${name}"></output><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`).join("")}</div>
  <div class="fundamentals-charts${item.charts.length>1?" practice-grid":""}">${item.charts.map(label=>
    `<figure><figcaption>${label}</figcaption><canvas class="practice-chart" role="img" aria-label="${label}"></canvas></figure>`).join("")}</div>
  <dl class="fundamentals-results" aria-live="polite"></dl>
  <details class="practice-details fundamentals-details"><summary>公式与适用条件</summary>${item.derivation}</details>
  <details class="practice-details fundamentals-details"><summary>${item.readingTitle??"例题与读图"}</summary>${item.exercise}</details>
</section>`).join("");

const fundamentalsButtons = [...fundamentalsTabs.querySelectorAll("button")];
const fundamentalsRedraw = fundamentalsPage.topics.map((item,i)=>{
  const panel = pId("fundamentals-panel-"+i);
  const fields = [...panel.querySelectorAll("input,select")];
  const charts = [...panel.querySelectorAll("canvas")];
  const results = panel.querySelector("dl");
  function render(){
    if(panel.hidden || !charts[0].clientWidth)return;
    const values = Object.fromEntries(fields.map(input=>[input.name,Number(input.value)]));
    for(const [name,,,,, ,unit=""] of item.inputs){
      const output=panel.querySelector('[data-output="'+name+'"]');
      if(output)output.textContent=pNumber(values[name],5)+(unit?" "+unit:"");
    }
    const rows = item.draw(charts,values);
    results.replaceChildren(...rows.map(([label,value])=>{
      const div=document.createElement("div"), dt=document.createElement("dt"), dd=document.createElement("dd");
      dt.textContent=label;dd.textContent=value;div.append(dt,dd);
      return div;
    }));
  }
  fields.forEach(input=>input.addEventListener("input",render));
  pWatch(render,...charts);
  return render;
});
function fundamentalsSelect(index, focus=false){
  fundamentalsButtons.forEach((button,i)=>{
    button.setAttribute("aria-selected",String(i===index));
    button.tabIndex=i===index?0:-1;
    pId("fundamentals-panel-"+i).hidden=i!==index;
  });
  if(focus)fundamentalsButtons[index].focus();
  fundamentalsRedraw[index]();
}
fundamentalsButtons.forEach((button,i)=>{
  button.addEventListener("click",()=>fundamentalsSelect(i));
  button.addEventListener("keydown",event=>{
    const count=fundamentalsButtons.length;
    const next={ArrowLeft:(i+count-1)%count,ArrowRight:(i+1)%count,Home:0,End:count-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    fundamentalsSelect(next,true);
  });
});
fundamentalsSelect(0);
