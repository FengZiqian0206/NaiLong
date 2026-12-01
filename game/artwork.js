import * as THREE from '../vendor/three.module.min.js';
import {WORLD} from './world.js?v=20261123b';
import {PANELS,TRANSITIONS,LEVEL3_ENTRY_RAMP,sceneAt,transitionAt,transitionTop,worldAt} from './scenes.js?v=20261127e';

// Arc-length overlaps. A longer dissolve in matching scenery softens the join
// without having to stretch the transition or repeat its landmarks.
const closingOverlap=15;
const edgeBlends=[[1.2,1.2],[1.2,1.65],[4.1,1.2],[3.0,2.45],[4.0,1.2],[closingOverlap,closingOverlap]];
const staggeredPanels=new Set([2,3,4,5]);
// Keep the illustrated curbs/steps through the first few columns of their destination.
const panelLead=[0,0,1.65,2.6,.4,0];
// The skyline of the factory approach starts across the far end of the lake.
// Keep the transition painting at a readable scale behind the long crossing.
const lakeApproach=620*PANELS[2].pixelScale;
// Pixel landmarks measured in the transition plate and its neighboring level.
// Keep these local registrations through the blend so each prop appears once.
const registrations=[
  [{x:605.5,y:605,levelY:552,sx:1.099,sy:1.100},
   {x:1916.5,y:593.5,levelY:542,sx:1.094,sy:1.094}],
  [{x:491.5,y:596,levelY:542,sx:1.110,sy:1.107},
   {x:1919.5,y:582.5,levelY:532,sx:1.096,sy:1.094}],
  [{x:523,y:580,levelY:532,sx:1.093,sy:1.095},
   {x:1855,y:676,levelY:621.5,sx:1.097,sy:1.093}],
  [{x:574,y:679,levelY:621.5,sx:1.098,sy:1.097},
   {x:1804,y:605,levelY:551,sx:1.097,sy:1.097}],
  [{x:526,y:547,levelY:552,sx:1.028,sy:1.009},
   {x:1658,y:555,levelY:548,sx:1.027,sy:1.008}],
];
// Pixel rows along the actual path through the new illustrations. Leaving the
// stairs on the back of the 5–6 crossing in the art keeps the front rim walkable.
const roadProfiles={
  2:[[605,574],[760,573],[1660,575],[1750,589],[1805,615]],
  3:[[706,666],[1424,666],[1538,652],[1665,644],[1740,626]],
  4:[[640,547],[735,548.5],[865,549.5],[1060,553],[1300,555],[1560,555]],
};
// Lift the distant scenery only across broad spans. The low foreground can
// still follow the walking surface, including the approach to the red stairs.
const sceneryProfiles={
  2:[[740,574],[1510,575]],
  3:[[770,666],[1370,666]],
};
function rowAlongRoad(anchors,x) {
  if(x<=anchors[0][0]) return anchors[0][1];
  for(let i=1;i<anchors.length;i++) {
    const [right,row]=anchors[i];
    if(x>right) continue;
    const [left,previous]=anchors[i-1];
    return THREE.MathUtils.lerp(previous,row,THREE.MathUtils.smoothstep(x,left,right));
  }
  return anchors.at(-1)[1];
}
const paintMargin=.14;
const pigmentSpacing=.077;
export const pigmentPoints=`
  uniform vec2 pointBands;
  uniform float pigmentTime;
  varying vec2 artWorld;
  vec2 pointSampleOffset;
  float pointCoverage,pointTone;

  vec2 pigmentHash(vec2 cell){
    vec3 bits=fract(cell.xyx*vec3(.1031,.103,.0973));
    bits+=dot(bits,bits.yzx+33.33);
    return fract((bits.xx+bits.yz)*bits.zy);
  }

  vec2 pigmentNoise(vec2 p){
    vec2 cell=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(pigmentHash(cell),pigmentHash(cell+vec2(1,0)),f.x),
      mix(pigmentHash(cell+vec2(0,1)),pigmentHash(cell+vec2(1)),f.x),f.y);
  }

  vec2 flowingPigment(vec2 world){
    vec2 noise=pigmentNoise(world*.24+pigmentTime*vec2(.24,-.16))-.5;
    vec2 p=world+noise*2.2;
    // Each eddy runs down to zero before its tile boundary. The noise above
    // carries neighboring grains through both quiet areas and rotating ones.
    vec2 tile=floor(p/12.);
    vec2 seed=pigmentHash(tile+vec2(5.,23.));
    vec2 radial=p-(tile+.5+(seed-.5)*.18)*12.;
    float falloff=1.-smoothstep(.1,1.,dot(radial,radial)/22.);
    float angle=falloff*1.45*sin(pigmentTime*.62+seed.y*6.283);
    float c=cos(angle),s=sin(angle);
    return mat2(.934,.357,-.357,.934)*(p+(mat2(c,s,-s,c)*radial-radial));
  }

  vec4 pigmentLayer(vec2 field,float spacing,float pixelWidth){
    vec2 grid=field/spacing;
    grid.x+=.5*mod(floor(grid.y),2.);
    vec2 cell=floor(grid),seed=pigmentHash(cell+17.*spacing);
    vec2 jitter=(seed-.5)*.35;
    vec2 offset=.5+jitter-fract(grid);
    float tone=fract(seed.x*3.1+seed.y*5.6);
    float radius=mix(.25,.345,tone);
    float footprint=pixelWidth/spacing;
    // Contain each disc in its own cell, including its feather. Average marks
    // smaller than a screen pixel to keep moving specks from scintillating.
    float aa=clamp(.48*footprint,.035,.16);
    float edge=.5-max(abs(jitter.x),abs(jitter.y));
    float coverage=1.-smoothstep(radius-aa,min(edge,radius+aa),length(offset));
    float resolved=1.-smoothstep(.48,1.05,footprint);
    return vec4(offset*spacing*resolved,mix(.275,coverage,resolved),mix(.5,tone,resolved));
  }

  void positionPigment(){
    vec2 field=flowingPigment(artWorld);
    vec2 right=dFdx(field),up=dFdy(field);
    float pixelWidth=max(length(right),length(up));
    vec4 dotPaint=pigmentLayer(field,pointBands.x,pixelWidth);
    if(pointBands.y>0.){
      vec4 coarse=pigmentLayer(field,pointBands.x*2.,pixelWidth);
      vec2 weighted=mix(dotPaint.xy*dotPaint.z,coarse.xy*coarse.z,pointBands.y);
      dotPaint=mix(dotPaint,coarse,pointBands.y);
      dotPaint.xy=weighted/max(.015,dotPaint.z);
    }
    pointCoverage=dotPaint.z;
    pointTone=dotPaint.w;
    // Convert the nearby grain center back to screen space. Its color stays
    // attached to the local illustration even when a current crosses a curb.
    float det=right.x*up.y-right.y*up.x;
    vec2 offset=dotPaint.xy;
    pointSampleOffset=abs(det)<1e-8?vec2(0.):clamp(vec2(offset.x*up.y-offset.y*up.x,
      right.x*offset.y-right.y*offset.x)/det,-2.,2.);
  }

  vec4 readPigment(sampler2D art,vec2 uv,float lod){
    vec4 original=texture2D(art,uv,lod);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    // Keep mip derivatives continuous while the color is sampled at a snapped
    // point center. Image silhouettes then stay readable even far from the ring.
    vec2 center=uv+dx*pointSampleOffset.x+dy*pointSampleOffset.y;
    float mipScale=exp2(lod);
    vec4 pigment=textureGrad(art,center,dx*mipScale,dy*mipScale);
    original.rgb=mix(original.rgb,pigment.rgb,.88*pointCoverage*smoothstep(.01,.30,pigment.a));
    return original;
  }

  vec3 pointillistPaint(vec3 color){
    // Keep the image legible in gaps while the denser clusters carry its chroma.
    float value=dot(color,vec3(.2126,.7152,.0722));
    vec3 wash=mix(vec3(value),color,.94)*.82;
    vec3 pigment=max(color+.13*(color-value),0.)*mix(1.22,1.57,pointTone);
    return mix(wash,pigment,pointCoverage);
  }`;
const edgePaint=`
  uniform float overviewSoftness;

  vec4 featheredPaint(sampler2D art,vec2 uv,float roadRow){
    bool sky=uv.y>.5;
    float inset=min(uv.y,1.-uv.y);
    // Give the firm ground its native paint even on tall plates with a low road.
    float inside=(sky?.17:clamp(roadRow*.63,.035,.13))
      +overviewSoftness*(sky?.11:.075);
    float hazeBias=overviewSoftness*1.18;
    vec4 picture=readPigment(art,uv,hazeBias);
    if(inset>=inside) return picture;

    // Let broad, low-frequency washes replace detail before the real edge.
    // The wash gathers colors from just inside the illustration, so no stems
    // or brush marks are mirrored or dragged into the blank sky/foundation.
    float signedInward=sky?-1.:1.;
    vec2 probe=vec2(uv.x,(sky?1.:0.)+signedInward*.034);
    vec4 wash=(2.*texture2D(art,probe,3.)+texture2D(art,probe+vec2(.034,0.),3.)+
      texture2D(art,probe-vec2(.034,0.),3.)+texture2D(art,probe+vec2(.021,.043*signedInward),3.)+
      texture2D(art,probe+vec2(-.021,.043*signedInward),3.))/6.;
    float detail=smoothstep(.004,inside,inset);
    vec4 color=mix(wash,picture,detail);
    float drift=(.011*sin(21.*uv.x)+.010*sin(49.*uv.x+1.9))*(1.-detail);
    color.a*=smoothstep(-${paintMargin}*.76,inside,inset+drift);
    return color;
  }`;
const transitionPaint=`
  uniform sampler2D art;
  uniform float transitionIndex;
  uniform vec2 paintedEdges,imageSize;
  uniform float rampStartsAt;
  ${edgePaint}

  float window(float p,float left,float right,float feather){
    return smoothstep(left-feather,left,p)*(1.-smoothstep(right,right+feather,p));
  }

  vec3 fairgroundApproach(vec3 paint,vec2 uv,float x,float relative,float worldHeight){
    float apron=window(relative,rampStartsAt,1.48,1.25);
    if(apron<=0.) return paint;
    float nativeRow=mix(598.,579.5,clamp((x-1927.5)/25.5,0.,1.));
    float newRow=(1.-artworkWarp.y)*imageSize.y;
    float difference=abs(nativeRow-newRow);
    float row=(1.-uv.y)*imageSize.y;
    float nativeDepth=row-nativeRow;
    float depth=-worldHeight*imageSize.y/artworkWarp.w;

    // Only replace the displaced curb. Preserve the scene above it and use
    // the original stone, including the same painted joints, on the new grade.
    float correction=smoothstep(.35,1.5,difference);
    float oldCurb=window(nativeDepth,-1.,15.,2.9);
    float wallRow=nativeRow-6.-max(0.,nativeDepth)*.26;
    vec3 wall=texture2D(art,vec2(uv.x,1.-wallRow/imageSize.y)).rgb;
    float baseRow=nativeRow+19.+max(0.,nativeDepth)*.43;
    vec3 base=texture2D(art,vec2(uv.x,1.-baseRow/imageSize.y)).rgb;
    float covered=smoothstep(-1.,.55,depth);
    vec3 cleared=mix(paint,mix(wall,base,covered),oldCurb);
    vec3 stone=texture2D(art,vec2(uv.x,1.-(nativeRow+depth)/imageSize.y)).rgb;
    float front=covered*(1.-smoothstep(15.,24.,depth));
    vec3 paving=mix(paint,mix(cleared,stone,front),correction);

    float lantern=smoothstep(1590.,1900.,x)*(1.-smoothstep(1915.,1954.,x));
    paving*=mix(vec3(1.),vec3(.93,.72,.73),lantern*front*.63);
    return mix(paint,paving,apron);
  }

  vec3 factoryApproach(vec3 paint,vec2 uv,float x,float worldHeight){
    float row=(1.-uv.y)*imageSize.y;
    // Replace the hanging treads with the dark masonry around them.
    float erase=max(window(x,1736.,1793.,9.)*window(row,569.,582.,5.),
      window(x,1780.,1856.,7.)*window(row,605.,624.,5.));
    vec3 wall=texture2D(art,uv+vec2(0.,24./imageSize.y)).rgb;
    paint=mix(paint,wall,erase);
    float lowerTread=window(x,1823.,1897.,7.)*window(row,639.,657.,5.);
    float masonryRow=mix(627.,632.,smoothstep(634.,662.,row));
    vec3 masonry=texture2D(art,vec2(uv.x,1.-masonryRow/imageSize.y)).rgb;
    paint=mix(paint,masonry,lowerTread);

    // Carry the painted bank and the factory's rough slab through the join.
    // The fence shadow dims reflections at the center of the new footing.
    float depth=-worldHeight*imageSize.y/artworkWarp.w;
    float bankX=1710.+(x-1740.)*.29;
    float slabX=1918.+max(0.,x-1805.)*.45;
    float irregularity=.57*sin(.23*x)+.38*sin(.61*x);
    float bankRow=573.+depth+irregularity;
    float slabRow=677.+depth+irregularity;
    vec3 bank=texture2D(art,vec2(bankX/imageSize.x,1.-bankRow/imageSize.y)).rgb;
    vec3 slab=texture2D(art,vec2(slabX/imageSize.x,1.-slabRow/imageSize.y)).rgb;
    float landing=smoothstep(1835.,1940.,x);
    vec3 path=mix(bank,slab,landing);
    float gateShadow=window(x,1790.,1874.,54.)*(1.-smoothstep(8.,104.,depth));
    path*=mix(vec3(1.),vec3(.23,.54,.66),gateShadow);
    float footprint=window(x,1733.,1925.,47.)*smoothstep(-1.6,2.8,depth);
    return mix(paint,path,footprint);
  }

  vec3 porchPaving(vec3 paint,vec2 uv,float x){
    float depth=(1.-uv.y)*imageSize.y-603.;
    float shade=window(x,1490.,1775.,225.);
    float stone=window(depth,-1.,8.5,4.);
    float face=window(depth,8.,31.,9.);
    float light=dot(paint,vec3(.2126,.7152,.0722));
    paint=mix(paint,paint*vec3(.76,.81,.87),shade*stone*smoothstep(.22,.77,light));
    return mix(paint,paint*vec3(1.12,1.1,1.07),shade*face);
  }

  vec3 stationApproach(vec3 paint,vec2 uv,float x){
    float row=(1.-uv.y)*imageSize.y;
    float roadRow=547.+3.*smoothstep(640.,865.,x);
    float stationLight=window(x,485.,572.,300.);
    float curb=window(row-roadRow,-1.8,8.6,4.);
    float warmth=smoothstep(-.045,.33,paint.r-paint.b);
    float grain=dot(paint,vec3(.2126,.7152,.0722));
    // Give both sides of the rim the same light at the junction, then let
    // the garden light return along the original cracks and stonework.
    vec3 coolStone=vec3(.25,1.12,1.44)*grain*mix(1.,1.15,warmth);
    paint=mix(paint,coolStone,stationLight*curb);
    float railing=stationLight*window(row,485.,544.,7.);
    return mix(paint,paint*vec3(.69,.99,1.15),railing*warmth*.48);
  }

  vec4 paint(vec2 uv){
    uv.y=uv.y*(1.+2.*${paintMargin})-${paintMargin};
    float x=uv.x*imageSize.x;
    float relative=artworkWarp.z;
    float worldHeight=(uv.y-artworkWarp.y)*artworkWarp.w;
    uv.y+=artworkWarp.x*(1.-smoothstep(.045,.25,abs(uv.y-artworkWarp.y)));
    vec4 color=featheredPaint(art,uv,artworkWarp.y+artworkWarp.x);
    if(transitionIndex==0.) color.rgb=porchPaving(color.rgb,uv,x);
    if(transitionIndex==1.) color.rgb=fairgroundApproach(color.rgb,uv,x,relative,worldHeight);
    if(transitionIndex==2.) color.rgb=factoryApproach(color.rgb,uv,x,worldHeight);
    // The neighboring paintings use different exposure even at landmarks
    // they share. Match the common colors near each edge before the dissolve.
    float left=1.-smoothstep(paintedEdges.x,paintedEdges.x+.075,uv.x);
    float right=smoothstep(paintedEdges.y-.075,paintedEdges.y,uv.x);
    if(transitionIndex==3.){
      float redSky=smoothstep(.16,.65,color.r);
      vec3 redGrade=max(color.rgb+redSky*vec3(.08,-.029,-.013),0.);
      color.rgb=mix(color.rgb,redGrade,left);
      float blueWall=smoothstep(.015,.065,color.b-color.r);
      color.rgb*=mix(vec3(1.),vec3(.55,1.04,1.04),right*blueWall);
    }
    if(transitionIndex==4.){
      vec3 wallGrade=color.rgb*vec3(1.,.62,.62)+vec3(.004,0.,0.);
      vec3 skyGrade=color.rgb+vec3(.012,.027,.024);
      color.rgb=mix(color.rgb,mix(wallGrade,skyGrade,smoothstep(.51,.79,uv.y)),left);
      color.rgb*=mix(vec3(1.),vec3(.82,1.07,.85),right);
      color.rgb=stationApproach(color.rgb,uv,x);
    }
    return color;
  }`;

const closingPaint=`
  uniform float closingAmount,overlap,overviewSoftness;
  uniform vec3 garden[5],home[5];

  float grainSeed(vec2 cell){
    return fract(sin(dot(cell,vec2(89.1,117.7)))*43758.5453);
  }

  float paperNoise(vec2 p){
    vec2 cell=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(grainSeed(cell),grainSeed(cell+vec2(1,0)),f.x),
      mix(grainSeed(cell+vec2(0,1)),grainSeed(cell+vec2(1)),f.x),f.y);
  }

  vec4 paint(vec2 uv){
    float height=mix(-13.,33.,uv.y);
    vec2 point=vec2(uv.x*17.,height*.24);
    float cloud=.72*paperNoise(point*.6)+.28*paperNoise(point*1.6+6.);
    float distance=clamp((uv.x-overlap)/(1.-2.*overlap),0.,1.);
    float middle=sin(3.14159*distance);
    float crossing=smoothstep(.05,.95,distance+(cloud-.5)*.28*middle);
    vec3 foundation=mix(garden[0],home[0],crossing);
    vec3 shadowLeaf=mix(garden[1],home[1],crossing);
    vec3 sky=mix(garden[2],home[2],crossing);
    vec3 paving=mix(garden[3],home[3],crossing);
    vec3 lightLeaf=mix(garden[4],home[4],crossing);

    // Overlapping banks and foliage pick up both illustrations' colors.
    float dabs=paperNoise(vec2(point.x*4.7,point.y*2.9)+cloud*2.7);
    float shrubs=3.2+4.8*paperNoise(vec2(point.x*.88,21.))+5.2*cloud;
    float bank=1.-smoothstep(shrubs-2.8,shrubs+2.0,height+2.6*dabs);
    float canopy=smoothstep(16.,26.,height+7.*cloud+4.*dabs);
    vec3 distant=sky*mix(.79,1.12,cloud);
    vec3 foliage=mix(shadowLeaf,lightLeaf,smoothstep(.31,.85,.68*dabs+.37*cloud)*.87);
    vec3 above=mix(distant,foliage,max(bank,canopy)*.86);
    above=mix(above,distant,.28*middle*smoothstep(3.,18.,height));

    // A thin, shaded stone surface connects the painted curbs. Break the
    // reflection with the light through the trees so it isn't a ribbon.
    float rock=paperNoise(point*vec2(2.5,.92)+8.);
    float roadHeight=height+(cloud-.5)*.43*middle;
    vec3 stone=foundation*mix(.74,1.34,rock);
    stone=mix(stone,lightLeaf,smoothstep(.57,.92,rock)*.20);
    vec3 wash=mix(stone,above,smoothstep(-.4,.55,roadHeight));
    float rim=smoothstep(-1.02,-.23,roadHeight)*(1.-smoothstep(.09,.7,roadHeight));
    vec3 surface=mix(stone,paving,mix(.42,.82,smoothstep(.22,.72,rock)));
    wash=mix(wash,surface,rim*.94);

    float fogHeight=height+(cloud-.5)*4.1;
    float fade=smoothstep(-12.7,-4.+overviewSoftness*1.1,fogHeight)*
      (1.-smoothstep(18.-overviewSoftness*3.5,32.9,fogHeight));
    fade*=smoothstep(-13.,-11.5,height)*(1.-smoothstep(31.5,33.,height));
    float ends=smoothstep(0.,overlap,uv.x)*smoothstep(0.,overlap,1.-uv.x);
    return vec4(wash,closingAmount*fade*ends);
  }`;

// Every artwork strip lies between two rays from the center of the ring.
// Project the four corners of the actual, rotated camera onto that same arc.
function viewportArc({x,y,angle},width,height) {
  const cos=Math.cos(angle),sin=Math.sin(angle);
  if(Math.abs(x*cos+y*sin)<=width/2 && Math.abs(y*cos-x*sin)<=height/2) {
    return {center:0,radius:WORLD.totalLength/2};
  }
  const middle=Math.atan2(x,y);
  let left=0,right=0;
  for(const dx of [-width/2,width/2]) {
    for(const dy of [-height/2,height/2]) {
      const corner=Math.atan2(x+dx*cos-dy*sin,y+dx*sin+dy*cos);
      const offset=THREE.MathUtils.euclideanModulo(corner-middle+Math.PI,2*Math.PI)-Math.PI;
      left=Math.min(left,offset);
      right=Math.max(right,offset);
    }
  }
  return {center:(middle+(left+right)/2)*WORLD.ringRadius,radius:(right-left)/2*WORLD.ringRadius};
}

const nightPaint=`
  uniform float nightAmount, nightTime, nightHome;
  uniform vec2 nightBand;

  float lightPool(vec2 point,vec2 center,vec2 radius) {
    vec2 offset=(point-center)/radius;
    return exp(-2.6*dot(offset,offset));
  }

  vec3 nightGrade(vec3 day,vec2 uv) {
    if(nightAmount<.001) return day;
    float luma=dot(day,vec3(.2126,.7152,.0722));
    vec3 night=day*vec3(.105,.145,.27)+luma*vec3(.015,.025,.064)+vec3(.004,.008,.023);
    if(nightHome>.5) {
      vec2 p=vec2(uv.x,uv.y*nightBand.x+nightBand.y);
      float lamp=lightPool(p,vec2(.102,.63),vec2(.100,.27));
      float door=lightPool(p,vec2(.495,.27),vec2(.072,.18))*.64;
      float clock=lightPool(p,vec2(.806,.46),vec2(.050,.15))*.86;
      float warmth=max(lamp,max(door,clock));
      vec3 amber=day*vec3(.72,.36,.20)+vec3(.095,.027,.007);
      night=mix(night,amber,warmth);

      vec2 grid=p*vec2(31.,10.33);
      float seed=fract(sin(dot(floor(grid),vec2(42.3,79.7)))*4531.37);
      vec2 drift=vec2(sin(nightTime*.67+seed*33.),cos(nightTime*.49+seed*27.))*.06;
      vec2 center=.24+.5*fract(seed*vec2(13.7,29.1))+drift;
      float distance=length(fract(grid)-center);
      float pulse=.52+.48*sin(nightTime*1.6+seed*43.);
      float spark=(1.-smoothstep(.014,.041,distance))+.23*(1.-smoothstep(.03,.15,distance));
      float outdoors=smoothstep(.50,.63,p.x)*smoothstep(.052,.19,p.y)*
        (1.-smoothstep(.76,.96,p.y))*(1.-.66*clock);
      night+=vec3(.59,.68,.16)*spark*outdoors*step(.74,seed)*pulse;
    }
    return mix(day,night,nightAmount);
  }`;

export function createPigmentUniforms() {
  return { pointBands:{value:new THREE.Vector2(pigmentSpacing,0)}, pigmentTime:{value:0} };
}

export async function addArtwork(scene,initialView,initialWidth,initialHeight,
  {night={value:0},pigment=createPigmentUniforms()}={}) {
  const loader=new THREE.TextureLoader();
  const nightTime={value:0};
  const closingAmount={value:0};
  const overviewSoftness={value:0};
  function meshStrip(start,end,column,uniforms,fragment,renderOrder=0) {
    const vertices=[],uv=[],warp=[],indices=[];
    const columns=Math.ceil((end-start)/.25);
    for(let i=0;i<=columns;i++) {
      const t=i/columns,s=start+(end-start)*t;
      const [bottom,top,u=t,shift=0,floor=0,relative=0,height=1]=column(s);
      const low=worldAt(s,bottom),high=worldAt(s,top);
      vertices.push(low.x,low.y,-2,high.x,high.y,-2);
      uv.push(u,0,u,1);
      warp.push(shift,floor,relative,height,shift,floor,relative,height);
      if(i<columns) indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setAttribute('paintWarp',new THREE.Float32BufferAttribute(warp,4));
    geometry.setIndex(indices);
    const material=new THREE.ShaderMaterial({
      uniforms:{nightAmount:night,nightTime,overviewSoftness,...pigment,nightHome:{value:0},nightBand:{value:new THREE.Vector2(1,0)},...uniforms},
      vertexShader:`attribute vec4 paintWarp;
        varying vec2 artworkUV,artWorld;
        varying vec4 artworkWarp;
        void main(){
          artworkUV=uv;artworkWarp=paintWarp;artWorld=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 artworkUV;
        varying vec4 artworkWarp;
        ${nightPaint}
        ${pigmentPoints}
        ${fragment}
        void main(){
          positionPigment();
          gl_FragColor=paint(artworkUV);
          gl_FragColor.rgb=pointillistPaint(nightGrade(gl_FragColor.rgb,artworkUV));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.renderOrder=renderOrder;
    return mesh;
  }
  function neutralRoad(start,end,floor) {
    return meshStrip(start,end,s=>{
      const top=floor(s);
      return [top-.3,top];
    },{},`
      vec4 paint(vec2 uv){
        vec3 color=mix(vec3(.26,.31,.29),vec3(.58,.64,.58),smoothstep(.68,.95,uv.y));
        return vec4(color,smoothstep(0.,.2,uv.y));
      }`, -1);
  }

  function buildPanel(panel,art,mask) {
    const {index,baseline,pixelScale,source,start,length}=panel;
    const end=start+length;
    if(!art) return neutralRoad(start,end,()=>3*pixelScale);
    const previous=TRANSITIONS[(index+PANELS.length-1)%PANELS.length];
    const next=TRANSITIONS[index];
    const artHeight=source.height*pixelScale;
    const margin=paintMargin*artHeight;
    const sourceBand={value:new THREE.Vector2(1+2*paintMargin,-paintMargin)};
    return meshStrip(start,end,()=>[(baseline-source.height)*pixelScale-margin,baseline*pixelScale+margin],{
      art:{value:art},
      mask:{value:mask??art},
      hasMask:{value:Number(Boolean(mask))},
      sourceBand,
      lakeMap:{value:new THREE.Vector4(source.width,source.artWidth??source.width,
        source.artWidth?source.platforms[0].x2:0,source.artWidth?source.platforms[1].x1:0)},
      nightHome:{value:Number(index===0)},
      nightBand:sourceBand,
      fadeIn:{value:edgeBlends[previous.index][1]/length},
      fadeDelay:{value:panelLead[index]/length},
      fadeOut:{value:(edgeBlends[next.index][0]+(source.artWidth?lakeApproach:0))/length},
      fadeInAmount:index===0?closingAmount:{value:1},
      fadeOutAmount:index===PANELS.length-1?closingAmount:{value:1},
      stagger:{value:Number(staggeredPanels.has(index))},
      floorUV:{value:1-baseline/source.height},
      stationDeparture:{value:Number(index===4)},
    },`
      uniform sampler2D art,mask;
      uniform float hasMask,fadeIn,fadeDelay,fadeOut,fadeInAmount,fadeOutAmount,stagger,floorUV,stationDeparture;
      uniform vec2 sourceBand;
      uniform vec4 lakeMap;
      ${edgePaint}
      vec4 paint(vec2 uv){
        uv.y=uv.y*sourceBand.x+sourceBand.y;
        vec2 sourceUV=uv;
        if(lakeMap.x>lakeMap.y){
          float x=uv.x*lakeMap.x;
          float extra=lakeMap.x-lakeMap.y;
          float middle=clamp((x-lakeMap.z)/(lakeMap.w-lakeMap.z),0.,1.);
          sourceUV.x=(x-middle*extra)/lakeMap.y;
        }
        vec4 color=featheredPaint(art,sourceUV,floorUV);
        // Offset the dissolve slightly with height so it doesn't read as a
        // vertical stripe on textured trunks or flat painted masonry.
        float row=clamp(uv.y,0.,1.);
        float weave=.33*(row-.45)+.09*sin(row*14.);
        float incomingWidth=fadeIn*(1.+stagger*weave);
        float outgoingWidth=fadeOut*(1.-stagger*weave);
        float incoming=fadeIn>0.?smoothstep(fadeDelay,fadeDelay+incomingWidth,uv.x):1.;
        float outgoing=fadeOut>0.?smoothstep(0.,outgoingWidth,1.-uv.x):1.;
        if(stationDeparture>.5){
          // Let the aligned path plate own the near side of the join, so
          // two versions of the same pavement edge never remain visible.
          float pavement=1.-smoothstep(.013,.052,abs(row-floorUV));
          float pathFade=smoothstep(fadeOut*.3,fadeOut*1.23,1.-uv.x);
          outgoing=mix(outgoing,pathFade,pavement);
        }
        float edgeFade=mix(1.,incoming,fadeInAmount)*mix(1.,outgoing,fadeOutAmount);
        // Raised platforms retain their visible contact surfaces; the two
        // pavement layers blend together across the seam.
        if(hasMask>.5){
          float black=min(texture2D(mask,uv).r,
            min(texture2D(mask,uv+vec2(0.,.004)).r,texture2D(mask,uv-vec2(0.,.004)).r));
          float elevated=smoothstep(.019,.035,uv.y-floorUV);
          edgeFade=mix(edgeFade,1.,elevated*(1.-smoothstep(.15,.7,black)));
        }
        color.a*=edgeFade;
        return color;
      }`);
  }
  function buildTransition(transition,stripStart,stripEnd,art) {
    const {index,groundStart,end}=transition;
    const start=transition.start-(index===2?lakeApproach:0);
    const top=s=>transitionTop(transition,s);
    if(index===PANELS.length-1) {
      // Match the painted skies, foliage and stone on each side of the join.
      const colors=hexes=>hexes.map(hex=>new THREE.Color(hex));
      return meshStrip(stripStart,stripEnd,s=>[top(s)-13,top(s)+33],{
        closingAmount,
        overlap:{value:closingOverlap/(stripEnd-stripStart)},
        garden:{value:colors(['#415375','#6b648e','#9fa0d3','#f3b7ab','#c58ea8'])},
        home:{value:colors(['#374449','#4b5545','#8a937b','#e7bc90','#9a9b5d'])},
      },closingPaint,-3);
    }
    if(!art) return neutralRoad(groundStart,end,top);
    const [entry,exit]=registrations[index];
    const before=PANELS[index],after=PANELS[index+1];
    const {pixelScale}=before;
    const {width,height}=art.image;
    const {exitTop,entryTop}=transition;
    const length=end-start;
    const startRow=entry.y+entry.sy*(before.baseline-exitTop/pixelScale-entry.levelY);
    const endRow=exit.y+exit.sy*(after.baseline-entryTop/after.pixelScale-exit.levelY);
    const leftRate=entry.sx/pixelScale,rightRate=exit.sx/after.pixelScale;
    const averageRate=(exit.x-entry.x)/length;
    const road=roadProfiles[index]&&[[entry.x,startRow],...roadProfiles[index],[exit.x,endRow]];
    const scenery=sceneryProfiles[index]&&[[entry.x,startRow],...sceneryProfiles[index],[exit.x,endRow]];
    return meshStrip(stripStart,stripEnd,s=>{
      const t=THREE.MathUtils.clamp((s-start)/length,0,1);
      // Preserve the scale at each join and distribute the width adjustment
      // through the unique middle of the plate.
      let sourceX=THREE.MathUtils.lerp(entry.x,exit.x,t)+length*t*(1-t)*
        ((1-t)*(leftRate-averageRate)-t*(rightRate-averageRate));
      if(s<start) sourceX=entry.x+(s-start)*leftRate;
      if(s>end) sourceX=exit.x+(s-end)*rightRate;
      const verticalScale=THREE.MathUtils.lerp(pixelScale/entry.sy,after.pixelScale/exit.sy,t);
      const middleRow=index===0?THREE.MathUtils.lerp(607,601,t):598;
      const roadIn=THREE.MathUtils.lerp(startRow,middleRow,THREE.MathUtils.smoothstep(s,start,start+5));
      let roadRow;
      if(road) {
        roadRow=rowAlongRoad(road,sourceX);
      } else if(index===1) {
        // Match the school curb along the grade, then register the arch
        // gently against its matching painting at the end of the bridge.
        roadRow=THREE.MathUtils.lerp(roadIn,endRow,THREE.MathUtils.smoothstep(s,end-12,end));
      } else {
        roadRow=THREE.MathUtils.lerp(roadIn,endRow,THREE.MathUtils.smoothstep(s,end-5,end));
      }
      const artHeight=height*verticalScale;
      const trackHeight=top(s);
      const broadT=THREE.MathUtils.smoothstep(sourceX,scenery?.at(-2)[0]??entry.x,exit.x);
      const sceneryHeight=THREE.MathUtils.lerp(exitTop,entryTop,broadT);
      const sceneryRow=scenery?rowAlongRoad(scenery,sourceX):roadRow;
      const ceiling=(scenery?sceneryHeight:trackHeight)+sceneryRow*verticalScale;
      const roadShift=(ceiling-trackHeight-roadRow*verticalScale)/artHeight;
      const safeShift=THREE.MathUtils.clamp(roadShift,-.085,.085);
      const floor=1+(trackHeight-ceiling)/artHeight;
      return [ceiling-(1+paintMargin)*artHeight,ceiling+paintMargin*artHeight,sourceX/width,safeShift,floor,s-end,artHeight];
    },{
      art:{value:art},
      transitionIndex:{value:index},
      imageSize:{value:new THREE.Vector2(width,height)},
      rampStartsAt:{value:-LEVEL3_ENTRY_RAMP.length-LEVEL3_ENTRY_RAMP.endBefore},
      paintedEdges:{value:new THREE.Vector2(entry.x/width,exit.x/width)},
    },transitionPaint,-2);
  }

  const cleanedPanels=['home/level1-pickups-clean.png','school/level2-badges-clean.png'];
  const strips=PANELS.map(panel=>{
    const files=panel.image?[cleanedPanels[panel.index]??panel.image]:[];
    if(files.length && panel.index<2) files.push('level'+(panel.index+1)+'_mask.jpg');
    return {start:panel.start,end:panel.start+panel.length,files,build:(art,mask)=>buildPanel(panel,art,mask)};
  });
  for(const transition of TRANSITIONS) {
    const {index,image}=transition;
    const closing=index===PANELS.length-1;
    const start=closing?transition.start-closingOverlap
      :image?transition.start-edgeBlends[index][0]*1.28-(index===2?lakeApproach:0):transition.groundStart;
    const end=closing?transition.end+closingOverlap
      :image?transition.end+panelLead[index+1]+edgeBlends[index][1]*1.28:transition.end;
    strips.push({start,end,files:image?[image]:[],build:art=>buildTransition(transition,start,end,art)});
  }

  async function loadStrip(strip) {
    const loaded=await Promise.allSettled(strip.files.map(file=>loader.loadAsync(new URL('./assets/'+file,import.meta.url).href)));
    const textures=loaded.filter(result=>result.status==='fulfilled').map(result=>result.value);
    try {
      const failure=loaded.find(result=>result.status==='rejected');
      if(failure) throw failure.reason;
      if(!strip.keep) return;
      if(textures[0]) textures[0].colorSpace=THREE.SRGBColorSpace;
      strip.mesh=strip.build(...textures);
      strip.textures=textures;
      strip.mesh.visible=strip.visible;
      scene.add(strip.mesh);
    } finally {
      if(!strip.mesh) for(const texture of textures) texture.dispose();
    }
  }

  const colors=['#9bb3a1','#83bce9','#302238','#0b2231','#163e53','#51486e'].map(color=>new THREE.Color(color));
  const nightSky=new THREE.Color('#182845');
  const overviewReady=Promise.resolve(true), overviewUnavailable=Promise.resolve(false);
  let overviewLoad=null;
  function update(progress,view,width,height,overview=false,overviewBlend=0,initial=false) {
    nightTime.value=performance.now()*.001;
    pigment.pigmentTime.value=nightTime.value;
    closingAmount.value=overview?THREE.MathUtils.smoothstep(Math.min(width,height),42,76):0;
    overviewSoftness.value=THREE.MathUtils.smoothstep(overviewBlend,.08,.9);
    // Octaves keep the dots legible through zoom while their positions stay
    // fixed in world space. Crossfade softly as the next octave takes over.
    const detail=Math.log2(Math.max(1,height/28));
    const band=Math.floor(detail);
    pigment.pointBands.value.set(pigmentSpacing*2**band,THREE.MathUtils.smoothstep(detail-band,.15,.96));
    const s=progress*WORLD.totalLength;
    const arc=viewportArc(view,width,height);
    const firstFrame=initial?[]:null;
    for(const strip of strips) {
      let distance=(strip.start+strip.end)/2-arc.center;
      distance-=Math.round(distance/WORLD.totalLength)*WORLD.totalLength;
      const gap=Math.abs(distance)-(strip.end-strip.start)/2-arc.radius;
      strip.visible=overview||gap<=0;
      // Fetch ahead when approaching and keep a wider buffer on the way out,
      // so reversing at a seam doesn't repeatedly load the same textures.
      strip.keep=overview||gap<=64;
      if(strip.mesh) {
        strip.mesh.visible=strip.visible;
        if(!strip.keep) {
          scene.remove(strip.mesh);
          strip.mesh.geometry.dispose();
          strip.mesh.material.dispose();
          for(const texture of strip.textures) texture.dispose();
          strip.mesh=strip.textures=null;
        }
      } else if(overview||gap<=32) {
        if(!strip.pending && (!strip.retryAt || performance.now()>=strip.retryAt)) {
          strip.pending=loadStrip(strip);
          strip.pending.then(()=>{strip.pending=null;},()=>{
            strip.pending=null;
            strip.retryAt=performance.now()+5000;
          });
        }
        if(initial && strip.visible && strip.pending) firstFrame.push(strip.pending);
      }
    }
    const index=sceneAt(s),transition=transitionAt(s);
    scene.background.copy(colors[index]);
    if(transition) {
      const t=THREE.MathUtils.smoothstep(s,transition.start,transition.end);
      scene.background.lerp(colors[(index+1)%colors.length],t);
    }
    scene.background.lerp(nightSky,night.value);
    if(initial) return Promise.all(firstFrame);
    if(!overview) {overviewLoad=null;return;}
    if(overviewLoad) return overviewLoad;
    const pending=strips.map(strip=>strip.pending).filter(Boolean);
    if(!pending.length) return strips.every(strip=>strip.mesh)?overviewReady:overviewUnavailable;
    const load=Promise.allSettled(pending).then(()=>{
      if(overviewLoad===load) overviewLoad=null;
      return strips.every(strip=>strip.mesh);
    });
    overviewLoad=load;
    return load;
  }
  await update(initialView.progress,initialView,initialWidth,initialHeight,false,0,true);
  return update;
}
