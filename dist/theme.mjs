const THEME_KEY='encore.theme';
export function mountTheme({onChange}={}){
  const button=document.createElement('button');button.id='theme-toggle';button.type='button';button.className='button theme-toggle';button.setAttribute('role','switch');button.setAttribute('aria-label','Dark mode');
  document.querySelector('header').append(button);
  function set(value,{notify=false}={}){
    const theme=value==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;
    button.setAttribute('aria-checked',String(theme==='dark'));
    button.innerHTML=theme==='dark'?'<span aria-hidden="true">☾</span> Dark mode':'<span aria-hidden="true">☀</span> Light mode';
    button.title=theme==='dark'?'Switch to light mode':'Switch to dark mode';
    try{localStorage.setItem(THEME_KEY,theme);}catch{}
    if(notify)onChange?.(theme);return theme;
  }
  set(document.documentElement.dataset.theme||'light');
  button.onclick=()=>set(document.documentElement.dataset.theme==='dark'?'light':'dark',{notify:true});
  return {set};
}
