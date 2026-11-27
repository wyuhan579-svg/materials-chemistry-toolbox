"use strict";

const fundamentalsPages = {};
const fColors = practiceColors;
const fR = 8.314462618;
const fBook = "https://www.tup.com.cn/bookscenter/bookcatalog?id=03896605";
const fPct = fraction => (100*fraction).toFixed(1)+"%";
const fAxes = (canvas,xMin,xMax,yMin,yMax,xLabel,yLabel) =>
  pPlot(canvas,{xMin,xMax,yMin,yMax,xLabel,yLabel});

function fGrainSites(count,aspect){
  const safeAspect=Math.max(0.05,aspect);
  let state=0x6d2b79f5;
  const next=()=>{
    state=(state+0x6d2b79f5)|0;
    let t=Math.imul(state^(state>>>15),1|state);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  const sites=[];
  for(let k=0;k<count;k++){
    let best=null,bestDist=-1;
    const candidates=k===0?1:8;
    for(let c=0;c<candidates;c++){
      const x=0.04+0.92*next(),y=0.04+0.92*next();
      let minD2=Infinity;
      for(let j=0;j<sites.length;j++){
        const dx=(x-sites[j][0])*safeAspect,dy=y-sites[j][1];
        const d2=dx*dx+dy*dy;
        if(d2<minD2)minD2=d2;
      }
      if(minD2>bestDist){bestDist=minD2;best=[x,y];}
    }
    sites.push(best);
  }
  return sites;
}

function fNearestGrain(x,y,sites,aspect){
  let index=0,distance=Infinity;
  for(let i=0;i<sites.length;i++){
    const [sx,sy]=sites[i],d=((x-sx)*aspect)**2+(y-sy)**2;
    if(d<distance){index=i;distance=d;}
  }
  return {index,distance};
}

function fRoot(low, high, increasing, iterations = 65) {
  for(let i=0;i<iterations;i++){
    const center=(low+high)/2;
    const residual=increasing(center);
    if(residual===0)return center;
    if(residual>0)high=center;
    else low=center;
  }
  return (low+high)/2;
}

function fClassicalNucleation(undercool, tension, angle) {
  const melting = 1350, latent = 1.8e9;
  const driving = latent * undercool/melting;
  const radius = 2*tension/driving;
  const barrier = (16*Math.PI*tension**3)/(3*driving**2);
  const cosine = Math.cos(angle*Math.PI/180);
  const cap = (2+cosine)*(1-cosine)**2/4;
  return {radius,barrier,cap,driving};
}

function fSolidificationPaths(c0,partition,solid) {
  const equilibrium = c0/(1+(partition-1)*solid);
  const scheil = c0*(1-solid)**(partition-1);
  return {equilibrium,scheil,equilibriumSolid:partition*equilibrium,scheilSolid:partition*scheil};
}

function fConstitutional(k,speed,gradient) {
  const diffusivity = 3e-9;
  const length = 1000*diffusivity/(speed*1e-6);
  const amplitude = 4 * 3 * (1/k - 1);
  const liquidus = z => amplitude*(-Math.expm1(-z/length));
  const actual = z => gradient*z;
  const threshold = amplitude/length;
  const peak = gradient < threshold ? length*Math.log(threshold/gradient) : 0;
  const extent=gradient<threshold?fRoot(peak,amplitude/gradient,z=>actual(z)-liquidus(z)):0;
  return {liquidus,actual,threshold,peak,length,extent};
}

function fRegularSolution(temperature, omega) {
  const Tc=omega/(2*fR), rt=fR*temperature;
  const xlog=x=>x===0?0:x*Math.log(x);
  const g=x=>(omega*x*(1-x)+rt*(xlog(x)+xlog(1-x)))/1000;
  const derivative=x=>omega*(1-2*x)+rt*Math.log(x/(1-x));
  if(temperature>=Tc)return {Tc,g,derivative};
  const spin=(1-Math.sqrt(1-temperature/Tc))/2;
  const bin=fRoot(1e-12,spin,derivative);
  return {Tc,g,derivative,spin,bin};
}

function fAnnealing(reduction, celsius, seconds) {
  const temperature=celsius+273.15;
  const half=78*(60/reduction)**1.45*Math.exp(125000/fR*(1/temperature-1/1053.15));
  const recovery=1-Math.exp(-seconds/(half*.48));
  const n=1.65;
  const transformed=1-Math.exp(-Math.LN2*(seconds/half)**n);
  const hard=190+1.75*reduction;
  const hardness=(hard-19*recovery)*(1-transformed)+145*transformed;
  const t95=half*(Math.log(20)/Math.LN2)**(1/n);
  return {half,recovery,transformed,hardness,t95};
}

function fBoundaryMotion(energy,radius,pinningRadius,volumePercent) {
  const curvature=2*energy/(radius*1e-6);
  const pinning=3*(volumePercent/100)*energy/(2*pinningRadius*1e-9);
  return {curvature,pinning,net:Math.max(0,curvature-pinning)};
}

function fAgeHardness(age) {
  return 64+84*(-Math.expm1(-((age/2.8)**1.3)))/(1+(age/29)**.84);
}

function fMarkerProfile(kappa,hours,D) {
  const halfSpan=0.4;
  const width=2*Math.sqrt(D*hours*3600)*1000;
  const eta=fRoot(-1,1,x=>x*Math.exp(x*x)-kappa*halfSpan/Math.sqrt(Math.PI));
  const marker=width*eta;
  const concentration=z=>0.5+halfSpan*diffusionErf(z/width);
  const cK=concentration(marker);
  return {width,marker,concentration,cK,dA:D*(1-(1-cK)*kappa),dB:D*(1+cK*kappa)};
}

function fMatanoProfile(broadening,hours,D,concentration) {
  const scale=2*Math.sqrt(D*hours*3600)*1000;
  const composition=z=>0.5+0.4*diffusionErf(z);
  const depth=z=>scale*(z+broadening*z**3);
  const eta=fRoot(-4,4,z=>composition(z)-concentration);
  const diffusivity=z=>D*(1+3*broadening*z*z)*(1+broadening*(z*z+1));
  return {scale,composition,depth,eta,diffusivity};
}
