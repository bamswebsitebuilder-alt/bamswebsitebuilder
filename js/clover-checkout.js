import {auth} from './firebase-config.js';
const form = document.getElementById('ck-clover-form');
const status = document.getElementById('ck-clover-status');
const open = document.getElementById('ck-clover-open');
const submit = form.querySelector('button');
const email = form.querySelector('.ck-clover-email');
const business = document.getElementById('ck-clover-business');
let businessOwner;
let selection;
let clover;
let mounting;
let paying = false;
let completed = false;

const money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);

function mount(config) {
  if (mounting) return mounting;
  mounting = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = config.sandbox ? 'https://checkout.sandbox.dev.clover.com/sdk.js' : 'https://checkout.clover.com/sdk.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  }).then(() => {
    clover = new window.Clover(config.publicToken, {merchantId: config.merchantId});
    const elements = clover.elements();
    for (const field of form.querySelectorAll('[data-clover-field]')) {
      elements.create(field.dataset.cloverField).mount('#' + field.id);
    }
  });
  return mounting;
}

try {
  const response = await fetch('/api/clover-checkout');
  if (response.ok) {
    const config = await response.json();
    window.bamEmbeddedClover = true;
    window.bamUpdateClover = next => {
      const unchanged = JSON.stringify(selection) === JSON.stringify(next);
      if (!unchanged) selection = next;
      if (!unchanged && !paying && !completed) {
        form.hidden = true;
        status.textContent = '';
      }
      open.hidden = !next || completed || !form.hidden;
      if (next) {
        open.textContent = 'Enter card details';
        submit.textContent = 'Pay ' + money(next.expectedAmount) + (next.method === 'deposit' ? ' deposit' : ' in full');
      }
    };

    open.addEventListener('click', async () => {
      const order = selection;
      const user = auth.currentUser;
      if (!user?.emailVerified) return;
      email.value = user.email || '';
      if (businessOwner !== user.uid) {
        business.value = '';
        businessOwner = user.uid;
      }
      open.disabled = true;
      try {
        await mount(config);
        if (selection === order && !completed) {
          form.hidden = false;
          open.hidden = true;
          email.focus({preventScroll: true});
          form.scrollIntoView({block: 'nearest'});
        }
      } catch {
        status.textContent = 'Card entry could not load. Contact BAM for help.';
      } finally {
        open.disabled = false;
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (paying || completed || !selection || form.hidden) return;
      const order = selection;
      const user = auth.currentUser;
      if (!user?.emailVerified) return;
      const businessName = businessOwner === user.uid ? business.value.trim() : '';
      paying = true;
      submit.disabled = true;
      status.textContent = 'Checking card details…';
      let submitted = false;
      try {
        const bearer = await user.getIdToken();
        const token = await clover.createToken();
        if (!token.token || selection !== order || auth.currentUser?.uid !== user.uid) {
          status.textContent = 'Check your card details and confirm your checkout selection.';
          return;
        }
        status.textContent = 'Processing payment…';
        submitted = true;
        const result = await fetch('/api/clover-checkout', {
          method: 'POST',
          headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + bearer},
          body: JSON.stringify({...order, source: token.token, termsAccepted: true, ...(businessName ? {businessName} : {})})
        });
        const data = await result.json();
        if (result.ok && data.id && data.amount === order.expectedAmount) {
          completed = true;
          open.hidden = form.hidden = true;
          status.textContent = 'Payment confirmed. Reference: ' + data.id;
        } else {
          if (![400, 402].includes(result.status)) completed = true;
          if (completed) open.hidden = form.hidden = true;
          status.textContent = data.error || 'Payment could not be confirmed. Contact BAM before paying again.';
        }
      } catch {
        if (submitted) {
          completed = true;
          open.hidden = form.hidden = true;
          status.textContent = 'Payment could not be confirmed. Contact BAM before paying again.';
        } else {
          status.textContent = 'Card details could not be verified. Please try again.';
        }
      } finally {
        paying = false;
        submit.disabled = completed;
      }
    });
    window.dispatchEvent(new Event('bam-clover-ready'));
  }
} catch {
  // The existing checkout remains available if Clover is not configured.
}
