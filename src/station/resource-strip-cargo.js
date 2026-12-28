
function renderRes(){
  r2Res();
}

function queueSave(){clearTimeout(saveT);saveT=setTimeout(saveGame,1500);}
function saveGame(){
  r2Save();
}

