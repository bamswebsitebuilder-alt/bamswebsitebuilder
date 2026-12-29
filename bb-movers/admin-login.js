document.addEventListener('DOMContentLoaded',()=>{
 const error=document.getElementById('login-error'),q=new URLSearchParams(location.search);
 if(q.get('error')==='invalid'){error.textContent='Incorrect username or password. Please try again.';error.classList.remove('hidden');}
 if(q.get('error')==='unavailable'){error.textContent='Demo admin login is temporarily unavailable. Please try again later.';error.classList.remove('hidden');}
 const toggle=document.getElementById('show-password'),password=document.getElementById('password');
 toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.textContent=show?'Hide':'Show';toggle.setAttribute('aria-label',show?'Hide password':'Show password');});
});
