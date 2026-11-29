// Runs last: tidy where add-on buttons sit in the toolbar.
(function(){
  "use strict";
  const pop=document.getElementById("fileMenuPop");
  const pdf=document.getElementById("pdfBtn");
  if(pop&&pdf){ pdf.textContent="Export presentation PDF…"; pop.insertBefore(pdf,pop.firstChild); }
  // Close a menu after choosing one of its actions.
  for(const m of document.querySelectorAll("#fileMenu .menu-pop button")) m.addEventListener("click",()=>document.getElementById("fileMenu").removeAttribute("open"));
})();
