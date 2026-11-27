"use strict";

const evansDefaults = {ea:-.65, ec:-.20, ba:.12, bc:.10, j0a:-.7, j0c:-1.4};
function evansIntersection({ea,ec,ba,bc,j0a,j0c}) {
  const anodic = u => ea + ba * (u-j0a);
  const cathodic = u => ec - bc * (u-j0c);
  const logJ = (ec-ea+ba*j0a+bc*j0c)/(ba+bc);
  const potential = anodic(logJ);
  return {anodic,cathodic,logJ,potential,current:10**logJ,activationDirection: potential>ea && potential<ec};
}

practiceLabs.corrosion = {
  title:"腐蚀极化图",
  parent:"physchem",
  markup:`
  <section class="practice-card">
    <h2>拖动 Tafel 分支，寻找混合电位</h2>
    <p class="practice-note">红色为阳极支，蓝色为阴极支。拖动任一条曲线可改变该反应的平衡电位，也可使用下方滑块。</p>
    <canvas class="practice-chart" id="evans-plot" role="img" aria-label="阳极和阴极 Tafel 曲线与交点"></canvas>
    <p class="practice-status" id="evans-result" role="status"></p>
    <p class="practice-note" id="evans-note"></p>
    <form id="evans-form" class="practice-controls">
      <label>阳极 Eₐ / V <output id="evans-ea-label"></output><input name="ea" type="range" min="-1.2" max="0.5" step="0.005" value="-0.65"></label>
      <label>阴极 E꜀ / V <output id="evans-ec-label"></output><input name="ec" type="range" min="-1.2" max="0.8" step="0.005" value="-0.20"></label>
      <label>阳极斜率 / V·dec⁻¹ <output id="evans-ba-label"></output><input name="ba" type="range" min="0.03" max="0.25" step="0.005" value="0.12"></label>
      <label>阴极斜率大小 / V·dec⁻¹ <output id="evans-bc-label"></output><input name="bc" type="range" min="0.03" max="0.25" step="0.005" value="0.10"></label>
      <label>阳极交换电流密度 log₁₀ j₀ₐ <output id="evans-j0a-label"></output><input name="j0a" type="range" min="-4" max="4" step="0.05" value="-0.7"></label>
      <label>阴极交换电流密度 log₁₀ j₀꜀ <output id="evans-j0c-label"></output><input name="j0c" type="range" min="-4" max="4" step="0.05" value="-1.4"></label>
      <button type="reset" id="evans-reset">恢复算例</button>
    </form>
    <details class="practice-details"><summary>交点公式与适用条件</summary>
      <p>以 u = log₁₀(|j|/(1 µA/cm²)) 为横坐标，各反应的平衡电位用相同的参比。阳极支 E = Eₐ + bₐ(u − u₀ₐ)，阴极支 E = E꜀ − b꜀(u − u₀꜀)。两条线相等时 u = (E꜀ − Eₐ + bₐu₀ₐ + b꜀u₀꜀)/(bₐ + b꜀)。</p>
      <p>实际开放电路的混合电位满足阳极与阴极分电流互相抵消。模型理想化为两个活化控制分支，忽略溶液欧姆降、扩散极限和钝化。虚线表示越过该反应平衡电位的外推段，实线区仍需确认实验上确有 Tafel 线性区。</p>
      <p><a href="https://knowledge.electrochem.org/encycl/art-c02-corrosion.htm" target="_blank" rel="noopener noreferrer">电化学学会 · 腐蚀电化学</a></p>
    </details>
  </section>`,
  mount() {
    const canvas=pId("evans-plot"), form=pId("evans-form");
    const fields=Object.keys(evansDefaults);
    const read=()=>Object.fromEntries(fields.map(name=>[name,form.elements[name].valueAsNumber]));
    let axes,drag=null;
    function paint() {
      const inputs=read(), model=evansIntersection(inputs);
      const xMin=Math.min(inputs.j0a,inputs.j0c,model.logJ)-1.5;
      const xMax=Math.max(inputs.j0a,inputs.j0c,model.logJ)+1.5;
      const extent=[inputs.ea,inputs.ec,model.potential];
      const spec={xMin,xMax,yMin:Math.min(...extent)-.18,yMax:Math.max(...extent)+.18,
        xLabel:"log₁₀ |j / (µA/cm²)|",yLabel:"电位 E / V"};
      axes=pPlot(canvas,drag?.spec ?? spec);
      if(axes){
        const {xMin: lo,xMax: hi,yMin,yMax}=axes.specification;
        for(const [zero,fn,color] of [[inputs.j0a,model.anodic,practiceColors.orange],[inputs.j0c,model.cathodic,practiceColors.blue]]){
          axes.line(color,[[lo,fn(lo)],[zero,fn(zero)]],1.6,[4,4]);
          axes.line(color,[[zero,fn(zero)],[hi,fn(hi)]],2.35);
          if(zero>=lo && zero<=hi && fn(zero)>=yMin && fn(zero)<=yMax)axes.dot(zero,fn(zero),color,3);
        }
        if(model.logJ>=lo && model.logJ<=hi && model.potential>=yMin && model.potential<=yMax){
          axes.line("#687c72",[[model.logJ,yMin],[model.logJ,model.potential]],1,[4,4]);
          axes.line("#687c72",[[lo,model.potential],[model.logJ,model.potential]],1,[4,4]);
          axes.dot(model.logJ,model.potential,practiceColors.green,5.5);
        }
      }
      for(const name of fields)pWrite("evans-"+name+"-label",pNumber(inputs[name]));
      pWrite("evans-result",`${model.activationDirection?"E_corr":"交点电位"} = ${model.potential.toFixed(4)} V · ${model.activationDirection?"j_corr":"交点电流密度"} = ${pNumber(model.current)} µA/cm²。`);
      pWrite("evans-note",model.activationDirection?"交点处阳极分电流和阴极分电流大小相等。":"交点落入外推方向，仅可读作数学交点。");
    }
    form.addEventListener("input",paint);
    form.addEventListener("submit",event=>event.preventDefault());
    form.addEventListener("reset",()=>requestAnimationFrame(paint));
    canvas.addEventListener("pointerdown",event=>{
      const at=pPointer(event,canvas,axes);
      if(!at?.inside || event.button!==0 || drag)return;
      const params=read(), model=evansIntersection(params);
      const field=Math.abs(model.anodic(at.x)-at.y)<=Math.abs(model.cathodic(at.x)-at.y)?"ea":"ec";
      drag={id:event.pointerId,field,y:at.y,start:params[field],spec:axes.specification};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove",event=>{
      if(!drag || drag.id!==event.pointerId)return;
      const at=pPointer(event,canvas,axes);
      if(!at)return;
      form.elements[drag.field].value=drag.start+at.y-drag.y;
      paint();
    });
    const finish=event=>{
      if(drag?.id!==event.pointerId)return;
      drag=null;
      paint();
    };
    canvas.addEventListener("pointerup",finish);
    canvas.addEventListener("pointercancel",finish);
    canvas.addEventListener("lostpointercapture",finish);
    pWatch(paint,canvas);
  },
};
