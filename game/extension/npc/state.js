export function createTeaVisit() {
  let phase='idle', elapsed=0, completed=false;
  return {
    get state(){return {phase,elapsed,completed};},
    accept(){if(!['idle','done'].includes(phase))return false;phase='tea';elapsed=0;return true;},
    pour(){if(phase!=='tea')return false;phase='pouring';elapsed=0;return true;},
    update(dt){if(!Number.isFinite(dt)||dt<=0)return;if(phase==='pouring'){elapsed+=dt;if(elapsed>=1.1)phase='thanks';}else if(phase==='done')elapsed+=dt;},
    finish(){if(phase!=='thanks')return false;const first=!completed;completed=true;phase='done';elapsed=0;return first;},
    cancel(){phase='idle';elapsed=0;},
    reset(){phase='idle';elapsed=0;completed=false;},
  };
}

export function createGardenInvitation() {
  let phase='idle', elapsed=0, completed=false, x=0, start=0, finish=0;
  return {
    get state(){return {phase,elapsed,completed,x,start,finish};},
    place(home){if(phase==='idle'&&Number.isFinite(home))x=home;},
    accept(home,goal){
      if(phase!=='idle'||!Number.isFinite(home)||!Number.isFinite(goal)||goal-home<80)return false;
      start=x=home;finish=goal;elapsed=0;phase='countdown';return true;
    },
    update(dt,player){
      if(!Number.isFinite(dt)||dt<=0)return;
      if(['countdown','running'].includes(phase)&&(!player?.active||player.x<start-180||player.x>finish+230)){
        phase='idle';x=start;elapsed=0;return;
      }
      if(phase==='countdown'){
        elapsed+=dt;if(elapsed>=2.4){phase='running';elapsed=0;}return;
      }
      if(phase==='running'){
        // The traveller waits with a player who stops, rather than finishing alone.
        const target=Math.max(start,Math.min(finish,player.x+12));
        x=Math.max(x,Math.min(target,x+110*dt));
        if(x>=finish-1&&player.x>=finish-12&&player.grounded)phase='arrived';
      }else if(phase==='returning'){
        x=Math.max(start,x-90*dt);if(x===start)phase='idle';
      }
    },
    finish(){if(phase!=='arrived')return false;const first=!completed;completed=true;phase='returning';return first;},
    cancel(){phase='idle';x=start;elapsed=0;},
    reset(){phase='idle';x=start;elapsed=0;completed=false;},
  };
}
