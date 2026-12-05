function fitArticle(){
  const scale=Math.min(1,document.documentElement.clientWidth/1080);
  document.documentElement.style.setProperty('--scale',scale);
}
fitArticle();
window.addEventListener('resize',fitArticle);
