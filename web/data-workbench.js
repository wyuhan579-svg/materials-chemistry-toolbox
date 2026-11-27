"use strict";

const dataCases={
  carburizing:{
    title:"渗碳剖面 · 实验与模型", xName:"深度 / mm", yName:"碳 / wt% C", units:"wt% C",
    columns:["depth_mm","carbon_wt_pct"], maxX:100,maxY:10,fixedY:1, decimals:3, material:"EN16MnCr5 · CTC0.7",
    source:"Atraszkiewicz 与 Zgórniak，图 2 CTC0.7 橙色系列 · 图上抽读，按 0.01 mm 与 0.01 wt% C 记录。",
    points:[[.10,.82],[.34,.74],[.49,.63],[.60,.52],[.69,.41],[.83,.29],[1,.21],[1.16,.18],[1.35,.16]],
    fields:[["temperature","试验温度","℃",1000,20,2000],["minutes","模型时长","min",63.5,.01,1e5],
      ["c0","心部 C₀","wt% C",.16,0,5],["cs","表面 Cₛ","wt% C",.83,0,5],
      ["logD","模型 log₁₀ D","D 用 m²/s",-10.2,-16,-7]],
    model:x=>v=>v.c0+(v.cs-v.c0)*diffusionErfc(x/1000/(2*Math.sqrt(10**v.logD*v.minutes*60))),
    best(values,objective){
      return {...values,logD:dataMinimize(-16,-7,logD=>objective({...values,logD}))};
    },
    notes:`<p>资料为 EN16MnCr5 的低压渗碳剖面，论文表 1 给出心部约 0.16 wt% C。按表 2 取 1000 ℃、渗碳段合计 9.5 min 与扩散段合计 54 min。试验温度保存在工况记录，模型中的 D 单独调整。</p>
      <p>用 C(x,t) = C₀ + (Cₛ − C₀) erfc[x/(2√Dt)] 对照，按半无限体、常 D、表面恒浓度处理。实际工艺分段，拟合的 D 是本算例下的有效参数。同一剖面主要约束 Dt。</p>
      <p><a href="https://www.mdpi.com/1996-1944/18/22/5173#fig_body_display_materials-18-05173-f002" target="_blank" rel="noopener noreferrer">Atraszkiewicz 与 Zgórniak，2025 · 图 2、表 1 和表 2</a> · <a href="index.html#fit" target="_top">返回教学渗碳拟合</a></p>`,
  },
  recrystallization:{
    title:"再结晶动力学 · 实验与模型", xName:"保温时间 / s", yName:"再结晶体积分数 / %", units:"百分点",
    columns:["time_s","recrystallized_pct"],maxX:1e7,maxY:100,fixedY:100,decimals:2,material:"Ti 稳定 IF 钢 · 冷轧压下率 90%",
    source:"Reyes Barragan 等，图 4(a) 的橙色标记 · 体积分数按图约读至 1 个百分点，时间按文中保温系列。",
    points:[[60,2],[120,7],[180,19],[240,47],[300,83],[360,93],[420,98]],
    fields:[["temperature","试验温度","℃",780,20,2000],["reduction","冷轧压下率","%",90,0,99.9],
      ["half","半转变时间 t₀.₅","s",250,.01,1e7],["exponent","JMAK 指数 n","",3.2,.3,8]],
    model:x=>v=>100*(-Math.expm1(-Math.LN2*(x/v.half)**v.exponent)),
    best(values,objective){
      const search=exponent=>Math.exp(dataMinimize(Math.log(.01),Math.log(1e7),u=>objective({...values,exponent,half:Math.exp(u)})));
      const exponent=dataMinimize(.3,8,n=>objective({...values,exponent:n,half:search(n)}));
      return {...values,exponent,half:search(exponent)};
    },
    notes:`<p>以文中 90% 冷轧 Ti 稳定 IF 钢、780 ℃ 等温退火为基准。采用 X = 1 − exp[−ln(2)(t/t₀.₅)ⁿ]，直接在体积分数尺度上拟合 t₀.₅ 和 n。温度及压下率是工况记录，跨温度或压下率比较应换用对应测点重新拟合。</p>
      <p>残差是实测分数减模型分数，单位为百分点。本页使用图中测点的近似数字化读数。</p>
      <p><a href="https://onlinelibrary.wiley.com/doi/10.1155/2019/8674323" target="_blank" rel="noopener noreferrer">Reyes Barragan 等，2019 · 图 4(a)</a> · <a href="index.html#annealing" target="_top">返回回复与再结晶教学页</a></p>`,
  },
};
const dataMaxLength=262144, dataMaxRows=1000;
const dataRequested=new URLSearchParams(location.search).get("kind");
const dataKind=Object.hasOwn(dataCases,dataRequested)?dataRequested:"carburizing";
const dataCase=dataCases[dataKind];
const dataStorageKey="materials-workbench-v1:"+dataKind;
const dataParams=pId("data-params"), dataChart=pId("data-chart"), dataResidual=pId("data-residuals");

function dataMinimize(lo, hi, objective){
  for(let i=0;i<45;i++){
    const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
    if(objective(a)>objective(b))lo=a;else hi=b;
  }
  return (lo+hi)/2;
}

function dataValidPoints(items,model){
  return Array.isArray(items)&&items.length>=2&&items.length<=dataMaxRows&&items.every((point,i)=>
    Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&point[0]>=0&&point[0]<=model.maxX&&
    point[1]>=0&&point[1]<=model.maxY&&(i===0||point[0]>items[i-1][0]));
}

function dataReadCsv(input,model){
  if(typeof input!=="string" || input.length>dataMaxLength)throw Error("CSV 大小须在 256 KB 以内。");
  const lines=input.replace(/^\uFEFF/,"").split(/\r\n|\n|\r/).filter(line=>line.trim().length);
  const split=line=>line.split(",").map(s=>s.trim().replace(/^"([^"]*)"$/,"$1"));
  const header=split(lines.shift()??"");
  const exported=[...model.columns,"model","residual"];
  if(![model.columns,exported].some(schema=>schema.join(",")===header.join(",")))throw Error("CSV 列名应为 "+model.columns.join(",")+"。");
  if(lines.length<2||lines.length>dataMaxRows)throw Error("请输入 2–1000 行测点。");
  const numeric=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const points=lines.map((line,i)=>{
    const cells=split(line);
    if(cells.length!==header.length||cells.some(v=>!numeric.test(v)))throw Error("第 "+(i+2)+" 行需要有效数值。");
    return cells.slice(0,2).map(Number);
  }).sort((a,b)=>a[0]-b[0]);
  if(!dataValidPoints(points,model))throw Error("请检查单位、数值范围和重复的横坐标。");
  return points;
}

const dataDefaults=()=>({
  material:dataCase.material,params:Object.fromEntries(dataCase.fields.map(([name,,,value])=>[name,value])),
  points:dataCase.points.map(point=>[...point]),imported:false,selected:0,
});
function dataRestore(){
  try{
    const value=JSON.parse(localStorage.getItem(dataStorageKey));
    if(!value||typeof value.material!=="string"||value.material.length>100||
      !dataValidPoints(value.points,dataCase)||!Number.isInteger(value.selected)||
      value.selected<0||value.selected>=value.points.length||typeof value.imported!=="boolean")return null;
    if(dataCase.fields.some(([name,,,,min,max])=>{
      const n=value.params?.[name];
      return !Number.isFinite(n)||n<min||n>max;
    }))return null;
    return value;
  }catch{return null;}
}

let dataState=dataRestore()??dataDefaults();
let dataAxes,dataResidualAxes;
document.title=dataCase.title+" · 材料化学工具箱";
pWrite("data-title",dataCase.title);
pId("data-notes").innerHTML=dataCase.notes;
pWrite("data-csv-format","接受 UTF-8 编码。表头 "+dataCase.columns.join("，")+"。从图中或表中选点后可查看单点残差。");
dataParams.innerHTML='<label>材料与工况名称<input name="material" type="text" maxlength="100" required></label>'+
  dataCase.fields.map(([name,label,unit,,min,max])=>`<label>${label} / ${unit||"无量纲"}<input name="${name}" type="number" min="${min}" max="${max}" step="any" required></label>`).join("");
pId("data-table").tHead.innerHTML=`<tr><th>测点</th><th>${dataCase.xName}</th><th>实验值</th><th>模型值</th><th>残差</th></tr>`;

function dataFill(){
  dataParams.elements.material.value=dataState.material;
  for(const [name] of dataCase.fields)dataParams.elements[name].value=dataState.params[name];
  dataDraw();
}
function dataInputs(){
  if(!dataParams.checkValidity())return false;
  const material=dataParams.elements.material.value.trim();
  if(!material)return false;
  dataState.material=material;
  dataState.params=Object.fromEntries(dataCase.fields.map(([name])=>[name,dataParams.elements[name].valueAsNumber]));
  return true;
}
const dataPredict=(x,params=dataState.params)=>dataCase.model(x)(params);
function dataSquaredError(params){
  return dataState.points.reduce((sum,[x,y])=>sum+(y-dataPredict(x,params))**2,0)/dataState.points.length;
}
function dataDraw(keepFocus=false){
  const {points,selected}=dataState, [sx,sy]=points[selected];
  const res=points.map(([x,y])=>[x,y-dataPredict(x)]);
  const xmax=points.at(-1)[0]*1.05;
  const ymax=Math.min(dataCase.maxY,Math.max(dataCase.fixedY,1.05*Math.max(...points.map(([,y])=>y),dataPredict(0))));
  const maxError=Math.max(...res.map(([,y])=>Math.abs(y)),dataCase.maxY===100?1:.005)*1.16;
  dataAxes=pPlot(dataChart,{xMin:0,xMax:xmax,yMin:0,yMax:ymax,xLabel:dataCase.xName,yLabel:dataCase.yName});
  dataResidualAxes=pPlot(dataResidual,{xMin:0,xMax:xmax,yMin:-maxError,yMax:maxError,xLabel:dataCase.xName,yLabel:"实验 − 模型 / "+dataCase.units});
  if(dataAxes){
    dataAxes.line(practiceColors.green,pSeries(0,xmax,x=>dataPredict(x)),2.5);
    points.forEach(([x,y],i)=>dataAxes.dot(x,y,i===selected?practiceColors.orange:practiceColors.blue,i===selected?5:3.5));
  }
  if(dataResidualAxes){
    dataResidualAxes.line("#64776f",[[0,0],[xmax,0]],1,[4,4]);
    res.forEach(([x,y],i)=>dataResidualAxes.dot(x,y,i===selected?practiceColors.orange:practiceColors.blue,i===selected?5:3.5));
  }
  pWrite("data-source",dataState.imported?"当前用本机导入的 CSV。原论文来源可在下方查看。":dataCase.source);
  const fmt=n=>n.toFixed(dataCase.decimals);
  pWrite("data-readout",`橙点 ${selected+1} · ${dataCase.xName.split(" / ")[0]} ${pNumber(sx)} · 实验 ${fmt(sy)} · 模型 ${fmt(dataPredict(sx))} · 残差 ${fmt(res[selected][1])} · RMSE ${fmt(Math.sqrt(dataSquaredError(dataState.params)))} ${dataCase.units}`);
  pId("data-table").tBodies[0].innerHTML=points.map(([x,y],i)=>`<tr data-selected="${i===selected}">
    <td><button type="button" data-point="${i}" aria-pressed="${i===selected}">${i+1}</button></td><td>${pNumber(x,7)}</td><td>${fmt(y)}</td>
    <td>${fmt(dataPredict(x))}</td><td>${fmt(res[i][1])}</td></tr>`).join("");
  if(keepFocus)pId("data-table").querySelector('[data-point="'+selected+'"]').focus({preventScroll:true});
}

dataParams.addEventListener("submit",event=>event.preventDefault());
dataParams.addEventListener("input",()=>{
  if(dataInputs()){pWrite("data-feedback","");dataDraw();}
  else pWrite("data-feedback","确认材料名称和数值取值范围。图中保留上一个有效工况。");
});
pId("data-fit").addEventListener("click",()=>{
  if(!dataInputs())return;
  dataState.params=dataCase.best(dataState.params,dataSquaredError);
  dataFill();
  pWrite("data-feedback","已按当前测点最小化均方残差。");
});
pId("data-save").addEventListener("click",()=>{
  if(!dataInputs())return;
  try{
    localStorage.setItem(dataStorageKey,JSON.stringify(dataState));
    pWrite("data-feedback","已保存材料、温度、时间参数、测点和当前选中位置。");
  }catch{pWrite("data-feedback","本机保存不可用，可以先导出 CSV。");}
});
pId("data-reset").addEventListener("click",()=>{
  dataState=dataDefaults();
  dataFill();
  pWrite("data-feedback","已恢复原论文测点和初始模型参数。如有已保存的工况，重新打开本页即可载入。");
});
pId("data-table").addEventListener("click",event=>{
  const button=event.target.closest("button[data-point]");
  if(button){dataState.selected=Number(button.dataset.point);dataDraw(true);}
});
[[dataChart,()=>dataAxes],[dataResidual,()=>dataResidualAxes]].forEach(([canvas,getAxes])=>{
  canvas.addEventListener("click",event=>{
    const hit=pPointer(event,canvas,getAxes());
    if(!hit?.inside)return;
    const points=dataState.points;
    dataState.selected=points.reduce((best,[x],i)=>Math.abs(x-hit.x)<Math.abs(points[best][0]-hit.x)?i:best,0);
    dataDraw();
  });
});

function dataImport(text){
  try{
    const points=dataReadCsv(text,dataCase);
    Object.assign(dataState,{points,selected:0,imported:true});
    dataDraw();
    pWrite("data-feedback","已导入 "+points.length+" 个测点。核对工况后可拟合或保存。");
  }catch(error){pWrite("data-feedback",error.message);}
}
const browserFile=pId("data-file");
pId("data-import").addEventListener("click",()=>{
  if(typeof window.MaterialsAndroid?.pickCsv==="function")window.MaterialsAndroid.pickCsv(dataKind);
  else browserFile.click();
});
browserFile.addEventListener("change",async()=>{
  const file=browserFile.files[0];
  if(!file)return;
  try{
    if(file.size>dataMaxLength)throw Error("CSV 大小须在 256 KB 以内。");
    dataImport(await file.text());
  }catch(error){pWrite("data-feedback",error.message);}
  finally{browserFile.value="";}
});
window.addEventListener("materials-csv-import",event=>{
  if(event.detail?.kind===dataKind)dataImport(event.detail.text);
});
function dataExportCsv(){
  return [[...dataCase.columns,"model","residual"].join(","),
    ...dataState.points.map(([x,y])=>{
      const fitted=dataPredict(x);
      return [x,y,Number(fitted.toPrecision(9)),Number((y-fitted).toPrecision(9))].join(",");
    })].join("\r\n")+"\r\n";
}
pId("data-export").addEventListener("click",()=>{
  if(!dataInputs())return;
  const csv=dataExportCsv();
  const filename=dataKind+"-comparison.csv";
  if(typeof window.MaterialsAndroid?.saveCsv==="function")window.MaterialsAndroid.saveCsv(csv,filename);
  else{
    const link=document.createElement("a");
    link.download=filename;link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=UTF-8"}));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
});
dataFill();
pWatch(()=>dataDraw(),dataChart,dataResidual);
