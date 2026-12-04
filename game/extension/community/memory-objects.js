// Small keepsakes are drawn directly inside the existing metal dialogue frame.
export function drawMemoryObjects(c,page){
  c.clearRect(0,0,480,220);
  const warm='#f7dcaa',edge='#98745d';
  for(let i=0;i<3;i++){
    c.save();c.translate(80+i*160,106);c.globalAlpha=i===page?1:.28;c.rotate((i-1)*.1);
    c.shadowColor='#f7c972';c.shadowBlur=i===page?14:0;c.strokeStyle=edge;c.lineWidth=3;
    if(i===0){
      const paper=c.createLinearGradient(-60,-40,70,40);paper.addColorStop(0,'#ffedc5');paper.addColorStop(1,'#d9b880');c.fillStyle=paper;c.fillRect(-61,-35,122,73);c.strokeRect(-61,-35,122,73);c.shadowBlur=0;
      c.setLineDash([3,4]);c.beginPath();c.moveTo(29,-31);c.lineTo(29,33);c.stroke();c.setLineDash([]);c.fillStyle='#6a5e51';c.font='bold 13px serif';c.fillText('OLD STATION',-50,-11);c.font='11px serif';c.fillText('往日 · 归途',-49,12);c.font='14px monospace';c.fillText('05',36,10);c.strokeStyle='#b96d5c';c.beginPath();c.arc(-23,18,12,0,Math.PI*2);c.stroke();
    }else if(i===1){
      c.fillStyle='#e7e6cf';c.beginPath();c.roundRect(-36,-33,72,67,[4,4,15,15]);c.fill();c.stroke();c.fillStyle='#486c77';c.fillRect(-36,-32,72,9);c.strokeStyle='#e8e1bf';c.lineWidth=9;c.beginPath();c.arc(37,-2,16,-Math.PI/2,Math.PI/2);c.stroke();c.strokeStyle=edge;c.lineWidth=2;c.beginPath();c.arc(37,-2,20,-Math.PI/2,Math.PI/2);c.stroke();c.strokeStyle='#d28d78';c.lineWidth=2;c.beginPath();c.moveTo(-14,-8);c.lineTo(12,17);c.moveTo(-15,17);c.lineTo(13,-8);c.stroke();
    }else{
      c.strokeStyle='#8eab89';c.lineWidth=4;c.beginPath();c.moveTo(-15,38);c.quadraticCurveTo(4,3,5,-31);c.stroke();c.fillStyle='#8fac8d';c.beginPath();c.ellipse(-8,13,17,6,-.6,0,Math.PI*2);c.ellipse(13,-2,15,5,.6,0,Math.PI*2);c.fill();for(let j=0;j<5;j++){const a=j*Math.PI*2/5;c.fillStyle='#d89bb7';c.beginPath();c.ellipse(5+Math.cos(a)*12,-30+Math.sin(a)*12,13,8,a,0,Math.PI*2);c.fill();}c.fillStyle=warm;c.beginPath();c.arc(5,-30,7,0,Math.PI*2);c.fill();c.strokeStyle='#e4c99d';c.beginPath();c.moveTo(-24,30);c.lineTo(1,40);c.stroke();
    }
    c.restore();c.save();c.globalAlpha=i===page?1:.5;c.fillStyle=warm;c.textAlign='center';c.font='16px "Microsoft YaHei",sans-serif';c.fillText(['旧车票','搪瓷茶杯','一朵压花'][i],80+i*160,177);c.font='13px "Segoe UI",sans-serif';c.fillText(['Old ticket','Enamel cup','Pressed flower'][i],80+i*160,199);c.restore();
  }
}
