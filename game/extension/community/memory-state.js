export function createStationMemory(){
  let phase='idle',held=0,elapsed=0,page=0;
  return {
    get state(){return {phase,held,elapsed,page,progress:Math.min(1,held/1.8)};},
    begin(){if(phase==='playing')return false;phase='listening';held=0;elapsed=0;page=0;return true;},
    next(){if(phase!=='playing')return false;if(page<2)page++;else phase='done';return true;},
    update(dt,{near,pressed,active=true}){
      if(!Number.isFinite(dt)||dt<=0)return;
      if(!active||!near){if(phase!=='idle'){phase='idle';held=0;elapsed=0;}return;}
      if(phase==='listening'){
        held=pressed?Math.min(1.8,held+dt):0;
        if(held>=1.8){phase='playing';elapsed=0;}
      }else if(phase==='playing'){elapsed+=dt;}
    },
    reset(){phase='idle';held=0;elapsed=0;page=0;},
  };
}
