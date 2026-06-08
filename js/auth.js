/* =========================================================
   AUTH MODULE — Google OAuth 2.0 + Local credential flow
   ========================================================= */

"use strict";

/* ── Helpers ── */
const $ = (sel) => document.querySelector(sel);

/** Switch between named views */
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const el = $(`#view-${name}`);
  if (el) el.classList.add('active');
}

/** Show / hide a banner element */
function showBanner(id, message, type = 'error') {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.className = `banner ${type} show`;
}
function hideBanner(id) {
  const el = $(id);
  if (el) el.className = 'banner';
}

/* ── JWT decoder (Google credential is a JWT) ── */
function decodeJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64).split('').map(c =>
        '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
      ).join('')
    );
    return JSON.parse(json);
  } catch { return null; }
}

/* ── Persist user in localStorage ── */
function saveUser(user) {
  localStorage.setItem('calc_user', JSON.stringify(user));
}
function loadUser() {
  try { return JSON.parse(localStorage.getItem('calc_user')); }
  catch { return null; }
}
function clearUser() {
  localStorage.removeItem('calc_user');
}

/* ── Populate calculator header ── */
function populateCalcHeader(user) {
  const nameEl  = $('#user-name');
  const emailEl = $('#user-email');
  const avatarContainer = $('#user-avatar-wrap');

  if (nameEl)  nameEl.textContent  = user.name  || 'User';
  if (emailEl) emailEl.textContent = user.email || '';

  if (avatarContainer) {
    if (user.picture) {
      avatarContainer.innerHTML =
        `<img class="user-avatar" src="${user.picture}" alt="${user.name}" referrerpolicy="no-referrer">`;
    } else {
      const initials = (user.name || 'U')
        .split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
      avatarContainer.innerHTML =
        `<div class="user-avatar-placeholder" aria-label="${user.name}">${initials}</div>`;
    }
  }
}

/* ── Google credential handler ── */
function handleGoogleCredential(response) {
  const payload = decodeJwt(response.credential);
  if (!payload) {
    showBanner('#signin-banner', 'Failed to decode Google credentials. Please try again.', 'error');
    return;
  }

  const user = {
    name:    payload.name    || payload.email,
    email:   payload.email   || '',
    picture: payload.picture || '',
    sub:     payload.sub,
    provider: 'google',
  };

  saveUser(user);
  populateCalcHeader(user);
  showView('calc');
  // Trigger calculator init (defined in calculator.js)
  if (typeof initCalculator === 'function') initCalculator();
}

/* ── Google Identity Services init ── */
function initGoogleAuth() {
  if (typeof GOOGLE_CLIENT_ID === 'undefined' ||
      GOOGLE_CLIENT_ID.includes('YOUR_GOOGLE_CLIENT_ID')) {
    // Show a helpful notice on both auth pages
    const msg = '⚠️ Google Sign-In is not configured yet — open config.js and paste your Client ID.';
    showBanner('#signin-banner', msg, 'info');
    showBanner('#signup-banner', msg, 'info');
    return;
  }

  if (typeof google === 'undefined' || !google.accounts) {
    console.warn('Google Identity Services not loaded.');
    return;
  }

  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleGoogleCredential,
    ux_mode: 'popup',
  });

  // Render branded buttons on both auth pages
  ['google-signin-btn-container', 'google-signup-btn-container'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      google.accounts.id.renderButton(el, {
        theme: 'filled_black',
        size: 'large',
        width: 340,
        text: id.includes('signup') ? 'signup_with' : 'signin_with',
        shape: 'rectangular',
        logo_alignment: 'left',
      });
    }
  });

  // Auto-select if previously signed in
  google.accounts.id.prompt();
}

/* ── Sign out ── */
function signOut() {
  if (typeof google !== 'undefined' && google.accounts) {
    const user = loadUser();
    if (user?.email) {
      google.accounts.id.revoke(user.email, () => {});
    }
    google.accounts.id.disableAutoSelect();
  }
  clearUser();
  // Reset calculator state
  if (typeof resetCalculator === 'function') resetCalculator();
  showView('signin');
}

/* ── Local credential sign-in (demo mode) ── */
function localSignIn(email, password) {
  const users = JSON.parse(localStorage.getItem('calc_local_users') || '{}');
  const stored = users[email.toLowerCase()];
  if (!stored) {
    showBanner('#signin-banner', 'No account found with that email. Please sign up first.', 'error');
    return false;
  }
  if (stored.password !== btoa(password)) {
    showBanner('#signin-banner', 'Incorrect password. Please try again.', 'error');
    return false;
  }
  const user = { name: stored.name, email: stored.email, picture: '', sub: email, provider: 'local' };
  saveUser(user);
  populateCalcHeader(user);
  showView('calc');
  if (typeof initCalculator === 'function') initCalculator();
  return true;
}

/* ── Local credential sign-up ── */
function localSignUp(name, email, password) {
  const users = JSON.parse(localStorage.getItem('calc_local_users') || '{}');
  const key = email.toLowerCase();
  if (users[key]) {
    showBanner('#signup-banner', 'An account with this email already exists. Please sign in.', 'error');
    return false;
  }
  users[key] = { name, email, password: btoa(password) };
  localStorage.setItem('calc_local_users', JSON.stringify(users));
  showBanner('#signup-banner', '✅ Account created! Signing you in…', 'success');
  setTimeout(() => localSignIn(email, password), 900);
  return true;
}

/* ── DOM ready ── */
document.addEventListener('DOMContentLoaded', () => {
  // ── Auto-login if session exists ──
  const existing = loadUser();
  if (existing) {
    populateCalcHeader(existing);
    showView('calc');
    if (typeof initCalculator === 'function') initCalculator();
  } else {
    showView('signin');
  }

  // ── Init Google Auth ──
  // Give GIS script a moment to load
  if (document.readyState === 'complete') {
    initGoogleAuth();
  } else {
    window.addEventListener('load', initGoogleAuth);
  }

  /* ── Sign-in form ── */
  const signinForm = $('#signin-form');
  if (signinForm) {
    signinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      hideBanner('#signin-banner');
      const email    = $('#signin-email').value.trim();
      const password = $('#signin-password').value;
      if (!email || !password) {
        showBanner('#signin-banner', 'Please fill in all fields.', 'error');
        return;
      }
      localSignIn(email, password);
    });
  }

  /* ── Sign-up form ── */
  const signupForm = $('#signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      hideBanner('#signup-banner');
      const name     = $('#signup-name').value.trim();
      const email    = $('#signup-email').value.trim();
      const password = $('#signup-password').value;
      const confirm  = $('#signup-confirm').value;
      if (!name || !email || !password || !confirm) {
        showBanner('#signup-banner', 'Please fill in all fields.', 'error');
        return;
      }
      if (password.length < 6) {
        showBanner('#signup-banner', 'Password must be at least 6 characters.', 'error');
        return;
      }
      if (password !== confirm) {
        showBanner('#signup-banner', 'Passwords do not match.', 'error');
        return;
      }
      localSignUp(name, email, password);
    });
  }

  /* ── View switchers ── */
  $('#go-signup')?.addEventListener('click', (e) => {
    e.preventDefault();
    hideBanner('#signin-banner');
    showView('signup');
  });
  $('#go-signin')?.addEventListener('click', (e) => {
    e.preventDefault();
    hideBanner('#signup-banner');
    showView('signin');
  });

  /* ── Sign out button ── */
  $('#btn-signout')?.addEventListener('click', signOut);
});
