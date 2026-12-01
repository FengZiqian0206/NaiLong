const tau = Math.PI * 2;

function makeKey() {
  const key = new Path2D();
  key.moveTo(-4,-1);
  key.bezierCurveTo(-6,0,-10,0,-12,-3);
  key.bezierCurveTo(-17,-3,-19,-7,-17,-11);
  key.bezierCurveTo(-16,-14,-13,-16,-10,-15);
  key.bezierCurveTo(-7,-18,-2,-16,-2,-12);
  key.bezierCurveTo(2,-10,2,-5,-1,-3);
  key.lineTo(15,10); key.lineTo(14,13); key.lineTo(11,12);
  key.lineTo(9,15); key.lineTo(6,13); key.lineTo(8,10);
  key.lineTo(5,8); key.lineTo(4,10); key.lineTo(2,8);
  key.lineTo(3,6); key.closePath();
  key.moveTo(-5.5,-9); key.ellipse(-10,-9,4.5,3.8,0,0,tau,true);
  return key;
}
const key = makeKey();
export const keyBob = time => Math.sin(time * 2.5) * 1.8;

export function paintKeyMask(ctx) {
  ctx.save();
  ctx.translate(24,24);
  ctx.rotate(.56);
  ctx.fill(key,'evenodd');
  ctx.restore();
}

export function paintKey(ctx, x, y, alpha, time) {
  ctx.save();
  ctx.translate(x, y + keyBob(time));
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 36);
  glow.addColorStop(0, 'rgba(255,219,136,.54)');
  glow.addColorStop(.45, 'rgba(253,164,74,.20)');
  glow.addColorStop(1, 'rgba(221,121,89,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-36, -36, 72, 72);
  ctx.rotate(.56);
  const metal = ctx.createLinearGradient(-10,-14,9,13);
  metal.addColorStop(0,'#fff4bd'); metal.addColorStop(.22,'#f4bd62');
  metal.addColorStop(.47,'#ae6a35'); metal.addColorStop(.68,'#ffe593');
  metal.addColorStop(1,'#cc8b46');
  ctx.fillStyle = metal; ctx.strokeStyle = '#653751'; ctx.lineWidth = 1.6;
  ctx.stroke(key); ctx.fill(key,'evenodd');
  ctx.strokeStyle = '#fff2b5'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-15,-11); ctx.quadraticCurveTo(-13,-15,-10,-13);
  ctx.moveTo(0,-1);ctx.lineTo(13,10);ctx.stroke();
  ctx.restore();
}

export function drawRay(ctx, origin, angle, length, intensity) {
  const [x,y] = origin;
  ctx.save();
  ctx.translate(x,y); ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  const gradient = ctx.createLinearGradient(0,0,length,0);
  gradient.addColorStop(0,'rgba(255,215,192,.29)');
  gradient.addColorStop(.55,'rgba(255,198,178,.12)');
  gradient.addColorStop(1,'rgba(255,203,183,.015)');
  ctx.globalAlpha = intensity;
  ctx.fillStyle = gradient;
  ctx.beginPath(); ctx.moveTo(0,-3); ctx.lineTo(length,-19);
  ctx.quadraticCurveTo(length+4,0,length,19); ctx.lineTo(0,3); ctx.fill();
  ctx.globalAlpha = intensity*.38;
  ctx.beginPath(); ctx.moveTo(0,-1); ctx.lineTo(length,-5);
  ctx.lineTo(length,5); ctx.lineTo(0,1); ctx.fill();
  ctx.restore();
}

function rng(seed) {
  return () => {
    seed = Math.imul(seed ^ seed >>> 16, 0x45d9f3b);
    seed ^= seed >>> 16;
    return (seed >>> 0) / 4294967296;
  };
}

const colors = ['#ffb25d','#ffdc83','#ed7789','#c796dc','#90cdcb'];

export function makeBurst(x,y,size,count,delay,seed,style=0) {
  const random = rng(seed);
  const particles = [];
  const color = Math.floor(random()*colors.length);
  for (let i=0; i<count; i++) {
    const a = (i + random()*.55) / count * tau;
    const speed = size * (.72+random()*.36) * (style===1 && i%3===0?.55:1);
    particles.push({
      vx:Math.cos(a)*speed, vy:Math.sin(a)*speed,
      life:.72+random()*.48, color:colors[(color + (i%4===0 ? 1 : 0))%colors.length],
      weight:random()*.9+.9,
    });
  }
  return {x,y,particles,t:-delay};
}

export function paintBurst(ctx, burst) {
  if (burst.t<0) return;
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  const t=burst.t;
  for (const p of burst.particles) {
    if(t>p.life) continue;
    const previous=Math.max(0,t-.065);
    const k1=1.2*(1-Math.exp(-1.35*t)), k0=1.2*(1-Math.exp(-1.35*previous));
    ctx.globalAlpha=Math.min(1,(p.life-t)*2.2);
    ctx.lineWidth=p.weight; ctx.strokeStyle=p.color;
    ctx.beginPath(); ctx.moveTo(burst.x+p.vx*k0,burst.y+p.vy*k0+19*previous*previous);
    ctx.lineTo(burst.x+p.vx*k1,burst.y+p.vy*k1+19*t*t); ctx.stroke();
  }
  if(t<.12){
    ctx.globalAlpha=(.12-t)/.12; ctx.fillStyle='#fff4cd';
    ctx.beginPath(); ctx.arc(burst.x,burst.y,3.2*(1-t/.12)+.7,0,tau); ctx.fill();
  }
  ctx.restore();
}
