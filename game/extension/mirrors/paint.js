const tau = Math.PI * 2;

export const keyBob = time => Math.sin(time * 2.5) * 1.8;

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
