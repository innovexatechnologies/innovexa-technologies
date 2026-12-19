/* ==========================================================================
   INNOVEXA TECHNOLOGIES — ADMIN PANEL CONTROLLER
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.InnovexaDB;
  var esc = DB.escapeHtml;

  var state = {
    client: null,
    user: null,
    activeTab: 'overview',
    projects: [],
    blogs: [],
    reviews: [],
    team: [],
    filters: {
      portfolioStatus: 'all',
      portfolioSearch: '',
      blogCategory: 'all',
      blogStatus: 'all',
      blogSearch: '',
      reviewStatus: 'pending',
      reviewSearch: '',
      reviewRating: 'all',
      reviewCategory: 'all',
      teamStatus: 'all',
      teamDepartment: 'all',
      teamSearch: ''
    },
    confirmAction: null
  };

  /* ---------- DOM References ---------- */
  var $ = function (id) { return document.getElementById(id); };

  var authView = $('authView');
  var authContainer = $('authContainer');
  var setupCard = $('setupCard');
  var appView = $('appView');
  var authAlert = $('authAlert');

  /* ---------- Toasts & Alerts ---------- */
  function showToast(message, type) {
    var stack = $('toastStack');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = message;
    stack.appendChild(el);
    window.setTimeout(function () {
      el.remove();
    }, 3600);
  }

  function showAuthAlert(message, type) {
    authAlert.hidden = !message;
    authAlert.className = 'alert ' + (type === 'success' ? 'alert-success' : type === 'info' ? 'alert-info' : 'alert-error');
    authAlert.textContent = message || '';
  }

  /* ---------- Unified Dropdown + Custom Typing Control ---------- */
  var proSelectInstances = [];

  function closeOtherProSelects(activeDropdown) {
    proSelectInstances.forEach(function (inst) {
      if (inst.dd !== activeDropdown) inst.close(false);
    });
  }

  function closeAllProSelects() {
    proSelectInstances.forEach(function (inst) {
      inst.close(false);
    });
  }

  function createProSelect(cfg) {
    var dd = $(cfg.dropdownId);
    var input = $(cfg.inputId);
    var toggle = $(cfg.toggleId);
    var menu = $(cfg.menuId);
    var options = $(cfg.optionsId);

    function isOpen() {
      return Boolean(dd && dd.classList.contains('is-open'));
    }

    function isCustom() {
      return Boolean(dd && dd.classList.contains('is-custom'));
    }

    function setInvalid(flag) {
      if (dd) dd.classList.toggle('is-invalid', Boolean(flag));
    }

    function close(restoreFocus) {
      if (dd) dd.classList.remove('is-open');
      if (menu) menu.hidden = true;
      if (input) input.setAttribute('aria-expanded', 'false');
      if (restoreFocus && input) {
        input.focus();
      }
    }

    function open() {
      if (!dd || !menu || !input) return;
      closeOtherProSelects(dd);
      if (typeof cfg.onBeforeOpen === 'function') cfg.onBeforeOpen();
      if (typeof cfg.renderOptions === 'function') cfg.renderOptions();
      dd.classList.add('is-open');
      menu.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (options) options.scrollTop = 0;
      window.requestAnimationFrame(function () {
        if (menu && !menu.hidden && typeof menu.scrollIntoView === 'function') {
          menu.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
    }

    function setMode(mode, value, opts) {
      if (!dd || !input) return;
      var focusInput = Boolean(opts && opts.focus);
      setInvalid(false);

      if (mode === 'other') {
        dd.classList.add('is-custom');
        input.readOnly = false;
        input.value = value != null ? String(value) : '';
        input.placeholder = cfg.customPlaceholder;
        input.title = input.value;
      } else {
        var nextVal = String(value || '').trim();
        dd.classList.remove('is-custom');
        input.readOnly = false;
        input.value = nextVal;
        input.placeholder = cfg.selectPlaceholder;
        input.title = nextVal;
      }

      if (focusInput) {
        input.focus();
        if (typeof input.setSelectionRange === 'function') {
          var pos = input.value.length;
          input.setSelectionRange(pos, pos);
        }
      }
    }

    var instance = {
      dd: dd,
      open: open,
      close: close,
      setMode: setMode,
      isCustom: isCustom,
      isOpen: isOpen,
      setInvalid: setInvalid,
      focus: function () { if (input) input.focus(); }
    };

    if (dd) {
      proSelectInstances.push(instance);
    }

    if (dd && input && toggle && menu) {
      input.addEventListener('click', function () {
        closeOtherProSelects(dd);
        if (isOpen()) {
          close(false);
        }
      });

      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (isOpen()) close(true);
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!isOpen()) open();
          return;
        }
        if (e.key === 'Escape' && isOpen()) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        }
      });

      input.addEventListener('input', function () {
        setInvalid(false);
        input.title = input.value;
        if (!input.value.trim()) {
          if (!isCustom()) {
            input.placeholder = cfg.selectPlaceholder;
          }
        }
        if (typeof cfg.onInput === 'function') cfg.onInput(input.value);
      });

      toggle.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (isOpen()) close(true);
        else open();
      });

      menu.addEventListener('click', function (e) {
        e.stopPropagation();
      });

      if (options) {
        options.addEventListener('click', function (e) {
          var otherBtn = e.target.closest('[' + cfg.otherAttr + ']');
          if (otherBtn) {
            e.stopPropagation();
            close(false);
            setMode('other', '', { focus: true });
            if (typeof cfg.renderOptions === 'function') cfg.renderOptions();
            if (typeof cfg.onSelectOther === 'function') cfg.onSelectOther();
            window.requestAnimationFrame(function () {
              if (input) input.focus();
            });
            return;
          }
          var optBtn = e.target.closest('[' + cfg.valueAttr + ']');
          if (!optBtn) return;
          e.stopPropagation();
          var val = optBtn.getAttribute(cfg.valueAttr) || '';
          close(false);
          if (typeof cfg.onSelectOption === 'function') cfg.onSelectOption(val);
        });
      }

      document.addEventListener('click', function (e) {
        if (isOpen() && !dd.contains(e.target)) {
          close(false);
        }
      });
    }

    return instance;
  }

  /* ---------- Modal Helpers ---------- */
  function openModal(id) {
    var modal = $(id);
    if (modal) modal.hidden = false;
  }

  function closeModal(id) {
    var modal = $(id);
    if (modal) modal.hidden = true;
    closeAllProSelects();
  }

  function openConfirm(title, message, proceedLabel, onProceed, btnVariantClass) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    var btn = $('confirmProceedBtn');
    btn.textContent = proceedLabel || 'Delete';
    btn.className = 'btn ' + (btnVariantClass || 'btn-danger');
    state.confirmAction = onProceed;
    openModal('confirmModal');
  }

  async function withButtonLock(btn, fn) {
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      await fn();
    } finally {
      btn.disabled = false;
    }
  }

  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      closeModal(btn.getAttribute('data-close-modal'));
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var openInst = proSelectInstances.find(function (inst) { return inst.isOpen(); });
      if (openInst) {
        e.preventDefault();
        openInst.close(openInst.isCustom());
        return;
      }
      document.querySelectorAll('.modal-backdrop').forEach(function (m) {
        if (!m.hidden) closeModal(m.id);
      });
    }
  });

  $('confirmProceedBtn').addEventListener('click', async function () {
    if (typeof state.confirmAction === 'function') {
      var fn = state.confirmAction;
      state.confirmAction = null;
      closeModal('confirmModal');
      await fn();
    }
  });

  /* ---------- Markdown-lite Renderer (for Blog Preview) ---------- */
  function renderSimpleMarkdown(text) {
    var blocks = String(text || '').split(/\n{2,}/);
    return blocks
      .map(function (block) {
        var trimmed = block.trim();
        if (!trimmed) return '';
        if (trimmed.indexOf('## ') === 0) {
          return '<h2>' + esc(trimmed.slice(3)) + '</h2>';
        }
        if (trimmed.indexOf('> ') === 0) {
          return '<blockquote>' + esc(trimmed.slice(2)) + '</blockquote>';
        }
        if (trimmed.indexOf('- ') === 0) {
          var items = trimmed
            .split('\n')
            .filter(function (line) { return line.trim().indexOf('- ') === 0; })
            .map(function (line) { return '<li>' + formatInline(line.trim().slice(2)) + '</li>'; })
            .join('');
          return '<ul>' + items + '</ul>';
        }
        return '<p>' + formatInline(trimmed).replace(/\n/g, '<br>') + '</p>';
      })
      .join('');
  }

  function formatInline(str) {
    return esc(str).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  /* ---------- Setup / Config Panel ---------- */
  function hasStaticFileConfig() {
    var base = window.INNOVEXA_SUPABASE_CONFIG || {};
    return Boolean((base.url || '').trim() && (base.anonKey || '').trim());
  }

  function syncSetupVisibility(forceShow) {
    var configured = DB.isConfigured();
    var staticConfigured = hasStaticFileConfig();
    var cfg = DB.getConfig();
    $('cfgUrl').value = cfg.url || '';
    $('cfgKey').value = cfg.anonKey || '';
    $('cfgBucket').value = cfg.mediaBucket || 'innovexa-media';

    var toggleBtn = $('toggleConfigDrawerBtn');
    if (toggleBtn) {
      toggleBtn.hidden = staticConfigured;
    }

    var showSetup = staticConfigured ? false : (Boolean(forceShow) || !configured);
    setupCard.hidden = !showSetup;
    authContainer.classList.toggle('is-wide', showSetup);

    if (!configured) {
      showAuthAlert('Supabase is not connected yet. Add your Project URL & Anon Key on the right (or in js/supabase-config.js).', 'info');
    } else {
      showAuthAlert('', '');
    }
  }

  $('toggleConfigDrawerBtn').addEventListener('click', function () {
    syncSetupVisibility(setupCard.hidden);
  });

  $('quickConfigForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var url = $('cfgUrl').value.trim();
    var key = $('cfgKey').value.trim();
    var bucket = $('cfgBucket').value.trim() || 'innovexa-media';
    if (!url || !key) {
      showAuthAlert('Please enter both Supabase URL and Anon Key.', 'error');
      return;
    }
    DB.saveLocalOverride(url, key, bucket);
    showAuthAlert('Supabase connection saved in this browser. You can now sign in!', 'success');
    await bootstrapAuth();
  });

  $('resetConfigBtn').addEventListener('click', async function () {
    DB.clearLocalOverride();
    syncSetupVisibility(false);
    showAuthAlert('Browser override cleared. Using js/supabase-config.js.', 'info');
    await bootstrapAuth();
  });

  /* ---------- Password Toggle ---------- */
  $('togglePasswordBtn').addEventListener('click', function () {
    var pwd = $('loginPassword');
    pwd.type = pwd.type === 'password' ? 'text' : 'password';
  });

  /* ---------- Auth & Official Gmail Two-Step Verification ---------- */
  var OFFICIAL_ADMIN_EMAIL = 'innovexa.technologies01@gmail.com';
  var CHALLENGE_TTL_MS = 10 * 60 * 1000;
  var pendingEmailVerification = null;
  var pendingApprovalAction = null;
  var resendCooldownTimer = null;
  var challengePollTimer = null;
  var isClaimingChallenge = false;
  var authBroadcast = typeof window.BroadcastChannel === 'function'
    ? new window.BroadcastChannel('innovexa_admin_auth')
    : null;

  function generatePollSecret() {
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      var bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      return Array.prototype.map.call(bytes, function (b) {
        return ('00' + b.toString(16)).slice(-2);
      }).join('');
    }
    var out = '';
    while (out.length < 64) {
      out += Math.random().toString(16).slice(2);
    }
    return out.slice(0, 64);
  }

  function getBrowserHint() {
    var ua = String((window.navigator && window.navigator.userAgent) || '');
    var browser = /Edg\//i.test(ua) ? 'Microsoft Edge'
      : /Chrome\//i.test(ua) ? 'Google Chrome'
      : /Firefox\//i.test(ua) ? 'Mozilla Firefox'
      : /Safari\//i.test(ua) ? 'Safari'
      : 'Web Browser';
    var os = /Windows/i.test(ua) ? 'Windows'
      : /Android/i.test(ua) ? 'Android'
      : /iPhone|iPad/i.test(ua) ? 'iOS'
      : /Mac OS/i.test(ua) ? 'macOS'
      : /Linux/i.test(ua) ? 'Linux'
      : 'Desktop';
    return browser + ' · ' + os;
  }

  function formatAuthErrorMessage(err, fallback) {
    var msg = (err && err.message) ? String(err.message) : (fallback || 'Authentication failed.');
    if (/rate\s*limit/i.test(msg)) {
      return 'Supabase default email limit (2 emails/hour) was reached. Enable Custom Gmail SMTP in Supabase Project Settings -> Auth -> SMTP Settings for unlimited daily logins.';
    }
    if (/admin_login_challenges|create_admin_login_challenge/i.test(msg)) {
      return 'Please run the updated admin/schema.sql in Supabase SQL Editor to enable cross-browser Gmail approval.';
    }
    return msg;
  }

  function stopChallengePolling() {
    if (challengePollTimer) {
      window.clearInterval(challengePollTimer);
      challengePollTimer = null;
    }
    isClaimingChallenge = false;
  }

  async function cancelRemoteChallenge(challenge) {
    if (!challenge || !challenge.challengeId || !challenge.pollSecret) return;
    try {
      var client = await DB.getClient({ persistSession: false });
      if (!client) return;
      await client.rpc('cancel_admin_login_challenge', {
        p_challenge_id: challenge.challengeId,
        p_poll_secret: challenge.pollSecret
      });
    } catch (e) {
      /* ignore cancel cleanup errors */
    }
  }

  async function pollChallengeOnce() {
    if (!pendingEmailVerification || isClaimingChallenge) return;
    if ((Date.now() - pendingEmailVerification.createdAt) > CHALLENGE_TTL_MS) {
      var expired = pendingEmailVerification;
      resetPendingVerification();
      cancelRemoteChallenge(expired);
      showAuthAlert('Sign-in confirmation expired. Please sign in again.', 'error');
      return;
    }

    isClaimingChallenge = true;
    try {
      var client = await DB.getClient({ persistSession: false });
      if (!client || !pendingEmailVerification) return;
      var res = await client.rpc('claim_admin_login_challenge', {
        p_challenge_id: pendingEmailVerification.challengeId,
        p_poll_secret: pendingEmailVerification.pollSecret
      });
      if (res.error) return;
      var data = res.data || {};
      if (data.status === 'approved' && data.access_token && data.refresh_token) {
        stopChallengePolling();
        await completeHandoffLogin(data.access_token, data.refresh_token, true);
      } else if (data.status === 'denied' || data.status === 'expired') {
        stopChallengePolling();
        resetPendingVerification();
        showAuthAlert(
          data.status === 'denied'
            ? 'Sign-in request was denied from your official Gmail.'
            : 'Sign-in confirmation expired. Please sign in again.',
          'error'
        );
      }
    } catch (e) {
      /* ignore transient poll error */
    } finally {
      isClaimingChallenge = false;
    }
  }

  function startChallengePolling() {
    stopChallengePolling();
    challengePollTimer = window.setInterval(pollChallengeOnce, 2000);
  }

  async function completeHandoffLogin(accessToken, refreshToken, skipRemoteCleanup) {
    if (!pendingEmailVerification || !accessToken || !refreshToken) return;
    var activeChallenge = pendingEmailVerification;
    stopChallengePolling();
    if (!skipRemoteCleanup) {
      cancelRemoteChallenge(activeChallenge);
    }
    try {
      showAuthAlert('Approval received! Opening Admin Studio...', 'info');
      var tabClient = await DB.getClient({ persistSession: false });
      var sessRes = await tabClient.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      if (sessRes.error) throw sessRes.error;
      var user = sessRes.data && sessRes.data.user;
      var isAdmin = await verifyAdminUser(tabClient, user);
      if (!isAdmin) {
        await tabClient.auth.signOut();
        throw new Error('Access denied: only the official admin account (' + OFFICIAL_ADMIN_EMAIL + ') is authorized.');
      }
      state.client = tabClient;
      await enterApp(user);
      showToast('Gmail confirmation approved! Signed in to Innovexa Admin Studio.', 'success');
    } catch (err) {
      resetPendingVerification();
      showAuthAlert(formatAuthErrorMessage(err, 'Could not complete Gmail confirmation in this tab.'), 'error');
    }
  }

  function handoffSessionToWaitingTab(session) {
    return new Promise(function (resolve) {
      if (!authBroadcast || !session || !session.access_token || !session.refresh_token) {
        resolve(false);
        return;
      }
      var settled = false;
      var timer = window.setTimeout(function () {
        if (settled) return;
        settled = true;
        authBroadcast.removeEventListener('message', onAck);
        resolve(false);
      }, 350);

      function onAck(evt) {
        if (settled) return;
        if (evt && evt.data && evt.data.type === 'handoff-ack') {
          settled = true;
          window.clearTimeout(timer);
          authBroadcast.removeEventListener('message', onAck);
          resolve(true);
        }
      }

      authBroadcast.addEventListener('message', onAck);
      authBroadcast.postMessage({
        type: 'handoff-session',
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    });
  }

  if (authBroadcast) {
    authBroadcast.addEventListener('message', function (evt) {
      if (!evt || !evt.data) return;
      if (evt.data.type === 'handoff-session' && pendingEmailVerification) {
        authBroadcast.postMessage({ type: 'handoff-ack' });
        completeHandoffLogin(evt.data.access_token, evt.data.refresh_token);
      }
    });
  }

  function isOfficialAdminEmail(email) {
    return String(email || '').trim().toLowerCase() === OFFICIAL_ADMIN_EMAIL;
  }

  function showAuthStep(step, doneVariant) {
    var isOtp = step === 'otp';
    var isApprove = step === 'approve';
    var isDone = step === 'done';
    var targetEmail = (pendingEmailVerification && pendingEmailVerification.email) || OFFICIAL_ADMIN_EMAIL;
    if ($('loginForm')) $('loginForm').hidden = isOtp || isApprove || isDone;
    if ($('otpVerifyWrap')) $('otpVerifyWrap').hidden = !isOtp;
    if ($('approvalPromptWrap')) $('approvalPromptWrap').hidden = !isApprove;
    if ($('confirmedDoneWrap')) $('confirmedDoneWrap').hidden = !isDone;
    if ($('otpTargetEmail')) $('otpTargetEmail').textContent = targetEmail;
    if ($('otpStepEmail')) $('otpStepEmail').textContent = targetEmail;
    if (!isOtp) {
      if ($('otpStatusBadge')) $('otpStatusBadge').classList.remove('is-confirmed');
      if ($('otpStatusText')) $('otpStatusText').textContent = 'Waiting for Gmail Confirmation';
    }
    if (isDone) {
      var denied = doneVariant === 'denied';
      if ($('doneStatusBadge')) {
        $('doneStatusBadge').classList.toggle('is-confirmed', !denied);
        $('doneStatusBadge').classList.toggle('is-denied', denied);
      }
      if ($('doneStatusLabel')) {
        $('doneStatusLabel').textContent = denied ? 'Access Denied' : 'Access Approved';
      }
      if ($('doneStatusMessage')) {
        $('doneStatusMessage').innerHTML = denied
          ? 'The sign-in request was <strong>denied</strong>. The waiting browser has been blocked.'
          : 'You approved the sign-in request. Your original browser window is now opening <strong>Innovexa Admin Studio</strong>. You can close this tab safely.';
      }
    }
  }

  function clearResendCooldown() {
    if (resendCooldownTimer) {
      window.clearInterval(resendCooldownTimer);
      resendCooldownTimer = null;
    }
    var btn = $('resendOtpBtn');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Resend Link';
    }
  }

  function startResendCooldown(seconds) {
    clearResendCooldown();
    var btn = $('resendOtpBtn');
    if (!btn) return;
    var remaining = seconds || 30;
    btn.disabled = true;
    btn.textContent = 'Resend (' + remaining + 's)';
    resendCooldownTimer = window.setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) {
        clearResendCooldown();
      } else {
        btn.textContent = 'Resend (' + remaining + 's)';
      }
    }, 1000);
  }

  function resetPendingVerification() {
    pendingEmailVerification = null;
    pendingApprovalAction = null;
    stopChallengePolling();
    clearResendCooldown();
    showAuthStep('login');
  }

  async function sendOfficialGmailConfirmation(email) {
    var client = await DB.getClient({ persistSession: false });
    if (!client) throw new Error('Supabase client is unavailable.');
    var redirectTo = window.location.origin + window.location.pathname;
    var otpRes = await client.auth.signInWithOtp({
      email: email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: redirectTo
      }
    });
    if (otpRes.error) throw otpRes.error;
  }

  async function verifyAdminUser(client, user) {
    if (!user || !isOfficialAdminEmail(user.email)) return false;
    var res = await client
      .from('admin_users')
      .select('user_id, email, full_name')
      .eq('user_id', user.id)
      .maybeSingle();
    if (res.error) throw res.error;
    return Boolean(res.data && isOfficialAdminEmail(res.data.email));
  }

  async function enterApp(user) {
    state.user = user;
    pendingEmailVerification = null;
    pendingApprovalAction = null;
    stopChallengePolling();
    clearResendCooldown();
    authView.hidden = true;
    appView.hidden = false;
    $('adminEmailDisplay').textContent = user.email || OFFICIAL_ADMIN_EMAIL;
    $('adminAvatar').textContent = (user.email || 'IA').slice(0, 2).toUpperCase();
    await loadAllData();
  }

  function enterAuth() {
    state.user = null;
    appView.hidden = true;
    authView.hidden = false;
    if ($('loginPassword')) $('loginPassword').value = '';
    resetPendingVerification();
    syncSetupVisibility(!DB.isConfigured());
  }

  function clearStoredAuthTokens() {
    try {
      Object.keys(window.localStorage).forEach(function (key) {
        if (/^sb-.*-auth-token$/i.test(key)) {
          window.localStorage.removeItem(key);
        }
      });
    } catch (e) {
      /* ignore storage errors */
    }
  }

  function stripAuthUrlParams() {
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }

  async function bootstrapAuth() {
    clearStoredAuthTokens();
    if (!DB.isConfigured()) {
      enterAuth();
      return;
    }

    var rawHash = String(window.location && window.location.hash ? window.location.hash : '').replace(/^#/, '');
    var rawSearch = String(window.location && window.location.search ? window.location.search : '').replace(/^\?/, '');
    var hashParams = new URLSearchParams(rawHash);
    var searchParams = new URLSearchParams(rawSearch);

    var urlError = hashParams.get('error_description') || searchParams.get('error_description') || hashParams.get('error') || searchParams.get('error');
    if (urlError) {
      stripAuthUrlParams();
      enterAuth();
      showAuthAlert('Gmail confirmation link expired or is invalid. Please sign in again.', 'error');
      return;
    }

    var hasAccessToken = Boolean(hashParams.get('access_token'));
    var authCode = searchParams.get('code');
    var tokenHash = searchParams.get('token_hash');
    var otpType = searchParams.get('type') || hashParams.get('type') || 'magiclink';

    if (hasAccessToken || authCode || tokenHash) {
      try {
        showAuthAlert('Verifying Gmail confirmation...', 'info');
        var callbackClient = await DB.getClient({ persistSession: false, detectSessionInUrl: true });
        var confirmedSession = null;

        if (tokenHash) {
          var verifyRes = await callbackClient.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType
          });
          if (verifyRes.error) throw verifyRes.error;
          confirmedSession = verifyRes.data && verifyRes.data.session;
        } else {
          var sessRes = await callbackClient.auth.getSession();
          if (sessRes.error) throw sessRes.error;
          confirmedSession = sessRes.data && sessRes.data.session;
        }

        stripAuthUrlParams();

        if (!confirmedSession || !confirmedSession.user) {
          throw new Error('Could not complete Gmail confirmation. Please sign in again.');
        }

        var isAdmin = await verifyAdminUser(callbackClient, confirmedSession.user);
        if (!isAdmin) {
          await callbackClient.auth.signOut();
          throw new Error('Access denied: only the official admin account (' + OFFICIAL_ADMIN_EMAIL + ') is authorized.');
        }

        // Check for an active pending cross-browser/cross-profile sign-in request
        var challengeRes = await callbackClient
          .from('admin_login_challenges')
          .select('id, browser_hint, created_at, expires_at')
          .eq('status', 'pending')
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .limit(1);

        var activeChallenge = (!challengeRes.error && challengeRes.data && challengeRes.data[0]) ? challengeRes.data[0] : null;
        if (activeChallenge) {
          pendingApprovalAction = {
            client: callbackClient,
            session: confirmedSession,
            challenge: activeChallenge
          };
          if ($('approveBrowserHint')) $('approveBrowserHint').textContent = activeChallenge.browser_hint || 'Web Browser';
          if ($('approveRequestTime')) $('approveRequestTime').textContent = DB.formatDate(activeChallenge.created_at) || 'Just now';
          showAuthAlert('', '');
          showAuthStep('approve');
          return;
        }

        var handedOff = await handoffSessionToWaitingTab(confirmedSession);
        if (handedOff) {
          callbackClient = null;
          showAuthAlert('', '');
          showAuthStep('done', 'approved');
          if (typeof window.close === 'function') {
            try { window.close(); } catch (e) { /* ignore browser close block */ }
          }
          return;
        }

        state.client = callbackClient;
        await enterApp(confirmedSession.user);
        showToast('Gmail confirmation verified! Signed in to Innovexa Admin Studio.', 'success');
        return;
      } catch (err) {
        stripAuthUrlParams();
        enterAuth();
        showAuthAlert(formatAuthErrorMessage(err, 'Gmail confirmation failed. Please try signing in again.'), 'error');
        return;
      }
    }

    try {
      state.client = await DB.getClient({ persistSession: false });
      enterAuth();
    } catch (err) {
      enterAuth();
      showAuthAlert(err.message || 'Unable to connect to Supabase.', 'error');
    }
  }

  $('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!DB.isConfigured()) {
      syncSetupVisibility(true);
      showAuthAlert('Please connect your Supabase project first.', 'error');
      return;
    }
    var email = $('loginEmail').value.trim();
    var password = $('loginPassword').value;
    if (!email || !password) {
      showAuthAlert('Please enter your admin email and password.', 'error');
      return;
    }
    if (!isOfficialAdminEmail(email)) {
      showAuthAlert('Access restricted to the official admin Gmail (' + OFFICIAL_ADMIN_EMAIL + ').', 'error');
      return;
    }

    var btn = $('loginSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Verifying credentials...';
    showAuthAlert('', '');

    try {
      var authClient = await DB.getClient({ persistSession: false });
      var res = await authClient.auth.signInWithPassword({ email: email, password: password });
      if (res.error) throw res.error;

      var isAdmin = await verifyAdminUser(authClient, res.data.user);
      if (!isAdmin) {
        await authClient.auth.signOut();
        throw new Error('Access denied: this user is not listed in public.admin_users.');
      }

      var pollSecret = generatePollSecret();
      var challengeRpc = await authClient.rpc('create_admin_login_challenge', {
        p_poll_secret: pollSecret,
        p_browser_hint: getBrowserHint()
      });
      await authClient.auth.signOut();
      if (challengeRpc.error || !challengeRpc.data) {
        throw challengeRpc.error || new Error('Could not initialize cross-browser approval challenge.');
      }

      var challengeObj = {
        email: email,
        challengeId: challengeRpc.data,
        pollSecret: pollSecret,
        createdAt: Date.now()
      };

      try {
        await sendOfficialGmailConfirmation(email);
      } catch (otpErr) {
        cancelRemoteChallenge(challengeObj);
        throw otpErr;
      }

      pendingEmailVerification = challengeObj;
      if ($('loginPassword')) $('loginPassword').value = '';
      showAuthStep('otp');
      startResendCooldown(60);
      startChallengePolling();
      showAuthAlert('Password verified! Confirmation link sent to ' + email + '. Approve from your Gmail — this tab will open automatically.', 'success');
    } catch (err) {
      showAuthAlert(formatAuthErrorMessage(err, 'Sign in failed.'), 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>Continue to Gmail Verification</span>';
    }
  });

  if ($('approveLoginBtn')) {
    $('approveLoginBtn').addEventListener('click', async function () {
      if (!pendingApprovalAction) return;
      var approveBtn = $('approveLoginBtn');
      var denyBtn = $('denyLoginBtn');
      approveBtn.disabled = true;
      if (denyBtn) denyBtn.disabled = true;
      approveBtn.textContent = 'Approving...';
      showAuthAlert('', '');

      try {
        var action = pendingApprovalAction;
        var upd = await action.client
          .from('admin_login_challenges')
          .update({
            status: 'approved',
            approved_access_token: action.session.access_token,
            approved_refresh_token: action.session.refresh_token,
            responded_at: new Date().toISOString()
          })
          .eq('id', action.challenge.id)
          .eq('status', 'pending');
        if (upd.error) throw upd.error;

        await handoffSessionToWaitingTab(action.session);
        pendingApprovalAction = null;
        showAuthStep('done', 'approved');
      } catch (err) {
        showAuthAlert(formatAuthErrorMessage(err, 'Could not approve sign-in request.'), 'error');
      } finally {
        approveBtn.disabled = false;
        if (denyBtn) denyBtn.disabled = false;
        approveBtn.innerHTML = '<span>✓ Yes, Allow Access</span>';
      }
    });
  }

  if ($('denyLoginBtn')) {
    $('denyLoginBtn').addEventListener('click', async function () {
      if (!pendingApprovalAction) return;
      var approveBtn = $('approveLoginBtn');
      var denyBtn = $('denyLoginBtn');
      denyBtn.disabled = true;
      if (approveBtn) approveBtn.disabled = true;
      denyBtn.textContent = 'Denying...';
      showAuthAlert('', '');

      try {
        var action = pendingApprovalAction;
        await action.client
          .from('admin_login_challenges')
          .update({
            status: 'denied',
            approved_access_token: null,
            approved_refresh_token: null,
            responded_at: new Date().toISOString()
          })
          .eq('id', action.challenge.id);
        await action.client.auth.signOut();
        pendingApprovalAction = null;
        showAuthStep('done', 'denied');
      } catch (err) {
        showAuthAlert(formatAuthErrorMessage(err, 'Could not deny sign-in request.'), 'error');
      } finally {
        denyBtn.disabled = false;
        if (approveBtn) approveBtn.disabled = false;
        denyBtn.innerHTML = '<span>✕ No, Deny</span>';
      }
    });
  }

  if ($('closeConfirmedTabBtn')) {
    $('closeConfirmedTabBtn').addEventListener('click', function () {
      if (typeof window.close === 'function') window.close();
    });
  }

  if ($('resendOtpBtn')) {
    $('resendOtpBtn').addEventListener('click', async function () {
      if (!pendingEmailVerification) {
        resetPendingVerification();
        return;
      }
      var btn = $('resendOtpBtn');
      btn.disabled = true;
      btn.textContent = 'Sending...';
      try {
        await sendOfficialGmailConfirmation(pendingEmailVerification.email);
        pendingEmailVerification.createdAt = Date.now();
        startResendCooldown(60);
        showAuthAlert('A fresh confirmation link was sent to ' + pendingEmailVerification.email + '.', 'info');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Resend Link';
        showAuthAlert(formatAuthErrorMessage(err, 'Could not resend confirmation link right now.'), 'error');
      }
    });
  }

  if ($('backToLoginBtn')) {
    $('backToLoginBtn').addEventListener('click', function () {
      var prev = pendingEmailVerification;
      resetPendingVerification();
      cancelRemoteChallenge(prev);
      showAuthAlert('', '');
    });
  }

  $('signOutBtn').addEventListener('click', function () {
    openConfirm(
      'Sign Out',
      'Are you sure you want to sign out of Innovexa Admin Studio?',
      'Yes, Sign Out',
      async function () {
        if (state.client) {
          await state.client.auth.signOut();
        }
        clearStoredAuthTokens();
        state.projects = [];
        state.blogs = [];
        state.reviews = [];
        state.team = [];
        switchTab('overview');
        enterAuth();
        showToast('Signed out successfully', 'info');
      },
      'btn-primary'
    );
  });

  /* ---------- Navigation & Mobile Sidebar ---------- */
  var TAB_META = {
    overview: {
      title: 'Dashboard Overview',
      subtitle: 'Monitor live content and approve client reviews'
    },
    portfolio: {
      title: 'Product Cards',
      subtitle: 'Add, edit and publish product cards with external links'
    },
    blogs: {
      title: 'Blog Articles',
      subtitle: 'Write, preview and publish Innovexa Journal articles'
    },
    reviews: {
      title: 'Reviews Moderation',
      subtitle: 'Approve pending user reviews before they appear on the website'
    },
    team: {
      title: 'Team Members',
      subtitle: 'Add and manage specialists displayed on the Our Team page'
    }
  };

  function closeMobileSidebar() {
    $('sidebar').classList.remove('is-open');
    if ($('sidebarBackdrop')) $('sidebarBackdrop').hidden = true;
    document.body.style.overflow = '';
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.nav-item').forEach(function (item) {
      item.classList.toggle('active', item.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-panel').forEach(function (panel) {
      panel.hidden = panel.id !== 'tab-' + tab;
    });
    var meta = TAB_META[tab] || TAB_META.overview;
    $('topbarTitle').textContent = meta.title;
    $('topbarSubtitle').textContent = meta.subtitle;
    closeMobileSidebar();
  }

  document.querySelectorAll('.nav-item').forEach(function (item) {
    item.addEventListener('click', function () {
      switchTab(item.dataset.tab);
    });
  });

  document.querySelectorAll('[data-goto-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTab(btn.getAttribute('data-goto-tab'));
    });
  });

  $('mobileMenuBtn').addEventListener('click', function () {
    var open = $('sidebar').classList.toggle('is-open');
    if ($('sidebarBackdrop')) $('sidebarBackdrop').hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  });

  if ($('sidebarBackdrop')) {
    $('sidebarBackdrop').addEventListener('click', closeMobileSidebar);
  }

  /* ---------- Load All Data ---------- */
  async function loadAllData() {
    try {
      var results = await Promise.all([
        state.client
          .from('portfolio_projects')
          .select('*')
          .order('created_at', { ascending: true })
          .order('sort_order', { ascending: true }),
        state.client
          .from('blog_posts')
          .select('*')
          .order('published_date', { ascending: false })
          .order('created_at', { ascending: false }),
        state.client
          .from('reviews')
          .select('*')
          .order('created_at', { ascending: false }),
        state.client
          .from('team_members')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
      ]);

      if (results[0].error) throw results[0].error;
      if (results[1].error) throw results[1].error;
      if (results[2].error) throw results[2].error;

      state.projects = results[0].data || [];
      state.blogs = results[1].data || [];
      state.reviews = results[2].data || [];

      if (results[3].error) {
        console.warn('team_members query error (run admin/schema.sql in Supabase):', results[3].error);
        state.team = [];
        state.teamSchemaMissing = true;
      } else {
        state.team = results[3].data || [];
        state.teamSchemaMissing = false;
      }

      renderAll();
    } catch (err) {
      showToast('Error loading data: ' + (err.message || err), 'error');
    }
  }

  $('refreshAllBtn').addEventListener('click', async function () {
    await loadAllData();
    showToast('Dashboard refreshed', 'success');
  });

  function renderAll() {
    renderStatsAndOverview();
    renderPortfolioGrid();
    renderBlogTable();
    renderReviewsList();
    renderTeamAdminGrid();
  }

  /* ---------- Overview & Stats ---------- */
  function renderStatsAndOverview() {
    var pending = state.reviews.filter(function (r) { return r.status === 'pending'; });
    var approved = state.reviews.filter(function (r) { return r.status === 'approved'; });
    var rejected = state.reviews.filter(function (r) { return r.status === 'rejected'; });
    var publishedProjects = state.projects.filter(function (p) { return p.is_published; });
    var publishedBlogs = state.blogs.filter(function (b) { return b.is_published; });

    var avg = approved.length
      ? (approved.reduce(function (sum, r) { return sum + Number(r.rating || 5); }, 0) / approved.length).toFixed(1)
      : '5.0';

    $('statPendingReviews').textContent = String(pending.length);
    $('statApprovedReviews').textContent = String(approved.length);
    $('statAvgRating').textContent = 'Average rating: ' + avg + ' ★';
    $('statPortfolioCount').textContent = String(state.projects.length);
    $('statPortfolioSub').textContent = publishedProjects.length + ' published on website';
    $('statBlogsCount').textContent = String(state.blogs.length);
    $('statBlogsSub').textContent = publishedBlogs.length + ' published articles';

    $('navPortfolioCount').textContent = String(state.projects.length);
    $('navBlogsCount').textContent = String(state.blogs.length);
    if ($('navTeamCount')) $('navTeamCount').textContent = String(state.team.length);

    var navPending = $('navPendingCount');
    navPending.textContent = String(pending.length);
    navPending.classList.toggle('has-pending', pending.length > 0);

    $('pillCountPending').textContent = String(pending.length);
    $('pillCountApproved').textContent = String(approved.length);
    $('pillCountRejected').textContent = String(rejected.length);
    $('pillCountAll').textContent = String(state.reviews.length);

    // Overview Pending Preview
    var listEl = $('overviewPendingList');
    var footEl = $('overviewPendingFoot');
    if (!pending.length) {
      listEl.innerHTML =
        '<div class="overview-pending-empty">' +
          '<div class="overview-empty-icon">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg>' +
          '</div>' +
          '<h4>All caught up</h4>' +
          '<p>No pending reviews waiting for moderation right now. New submissions from your Reviews page will appear here.</p>' +
          '<button type="button" id="overviewViewApprovedBtn" class="btn btn-secondary btn-sm">View Approved Reviews</button>' +
        '</div>';
      var viewApprovedBtn = $('overviewViewApprovedBtn');
      if (viewApprovedBtn) {
        viewApprovedBtn.addEventListener('click', function () {
          state.filters.reviewStatus = 'approved';
          $('reviewStatusPills').querySelectorAll('.pill-btn').forEach(function (b) {
            b.classList.toggle('active', b.dataset.status === 'approved');
          });
          switchTab('reviews');
          renderReviewsList();
        });
      }
    } else {
      listEl.innerHTML = pending.slice(0, 5).map(function (r) {
        return (
          '<div class="review-mod-card is-pending" style="padding:15px 16px;">' +
            '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<strong style="color:var(--text-bright);">' + esc(r.reviewer_name) + '</strong>' +
                '<span class="badge ' + (r.service_type === 'Student Review' ? 'badge-student' : 'badge-neutral') + '">' + esc(r.service_type) + '</span>' +
              '</div>' +
              '<span class="stars-display">' + '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating) + '</span>' +
            '</div>' +
            '<p style="margin:0 0 10px;font-size:0.87rem;color:var(--text-main);">“' + esc(r.review_text) + '”</p>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<span style="font-family:var(--font-mono);font-size:0.73rem;color:var(--text-dim);">' + esc(DB.formatDate(r.created_at)) + '</span>' +
              '<div style="display:flex;gap:8px;">' +
                '<button type="button" class="btn btn-success btn-sm" data-quick-approve="' + esc(r.id) + '">✓ Approve</button>' +
                '<button type="button" class="btn btn-danger btn-sm" data-quick-reject="' + esc(r.id) + '">✕ Reject</button>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      listEl.querySelectorAll('[data-quick-approve]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          withButtonLock(btn, function () { return updateReviewStatus(btn.dataset.quickApprove, 'approved'); });
        });
      });
      listEl.querySelectorAll('[data-quick-reject]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          withButtonLock(btn, function () { return updateReviewStatus(btn.dataset.quickReject, 'rejected'); });
        });
      });
    }

    if (footEl) {
      footEl.innerHTML =
        '<span>Queue Status: <strong style="color:var(--text-bright);">' + pending.length + ' pending</strong> · ' + approved.length + ' approved · ' + rejected.length + ' rejected</span>' +
        '<span>Avg Rating: <strong class="stars-display">' + esc(avg) + ' ★</strong></span>';
    }

    // Recent Summary
    var latestProject = state.projects.length ? state.projects[state.projects.length - 1] : null;
    var latestBlog = state.blogs[0];
    var publishedTeam = state.team.filter(function (m) { return m.is_published; });
    $('overviewRecentSummary').innerHTML =
      '<div class="summary-row"><span>Latest Product</span><strong>' + esc(latestProject ? latestProject.title : 'None yet') + '</strong></div>' +
      '<div class="summary-row"><span>Latest Blog</span><strong>' + esc(latestBlog ? latestBlog.title : 'None yet') + '</strong></div>' +
      '<div class="summary-row"><span>Reviews Live</span><strong>' + approved.length + ' approved / ' + pending.length + ' pending</strong></div>' +
      '<div class="summary-row"><span>Team Members</span><strong>' + publishedTeam.length + ' published / ' + state.team.length + ' total</strong></div>';
  }

  $('qaAddProject').addEventListener('click', function () { switchTab('portfolio'); openPortfolioModal(); });
  $('qaAddBlog').addEventListener('click', function () { switchTab('blogs'); openBlogModal(); });
  $('qaAddReview').addEventListener('click', function () { switchTab('reviews'); openReviewModal(); });
  if ($('qaAddTeam')) $('qaAddTeam').addEventListener('click', function () { switchTab('team'); openTeamModal(); });

  /* ========================================================================
     PORTFOLIO CRUD + IMAGE UPLOAD + LIVE PREVIEW
     ======================================================================== */
  function resolvePreviewImg(url) {
    var clean = DB.sanitizeUrl(url, true);
    if (!clean) return '';
    if (/^assets\//i.test(clean)) return '/' + clean;
    return clean;
  }

  function renderPortfolioGrid() {
    var grid = $('portfolioAdminGrid');
    var q = state.filters.portfolioSearch.toLowerCase();
    var status = state.filters.portfolioStatus;

    var items = state.projects.filter(function (p) {
      if (status === 'published' && !p.is_published) return false;
      if (status === 'draft' && p.is_published) return false;
      if (!q) return true;
      var haystack = [p.title, p.category, p.code_label, p.description, (p.tags || []).join(' ')].join(' ').toLowerCase();
      return haystack.indexOf(q) !== -1;
    });

    if (!items.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
          '<h4>No product cards found</h4>' +
          '<p>Add your first product card with an external link to showcase it on the website.</p>' +
          '<button type="button" id="emptyAddPfBtn" class="btn btn-primary">+ Add Product Card</button>' +
        '</div>';
      var emptyBtn = $('emptyAddPfBtn');
      if (emptyBtn) emptyBtn.addEventListener('click', function () { openPortfolioModal(); });
      return;
    }

    grid.innerHTML = items.map(function (p, idx) {
      var imgSrc = resolvePreviewImg(p.image_url);
      var safeUrl = DB.sanitizeUrl(p.project_url, false);
      var tagsHtml = (p.tags || []).map(function (t) {
        return '<span class="tag-chip">' + esc(t) + '</span>';
      }).join('');
      var displayCode = formatSequentialCodeLabel(p.code_label, idx);

      return (
        '<article class="admin-project-card">' +
          '<div class="admin-project-thumb">' +
            (imgSrc ? '<img src="' + esc(imgSrc) + '" alt="' + esc(p.title) + '">' : '') +
            '<div class="admin-project-thumb-badges">' +
              '<span class="badge badge-neutral">' + esc(displayCode) + '</span>' +
              '<span class="badge ' + (p.is_published ? 'badge-success' : 'badge-pending') + '">' + (p.is_published ? 'Published' : 'Hidden') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="admin-project-body">' +
            '<div class="admin-project-meta">' + esc(p.category) + ' · ' + esc(p.status_badge) + '</div>' +
            '<h4>' + esc(p.title) + '</h4>' +
            '<p>' + esc(p.description) + '</p>' +
            (tagsHtml ? '<div class="tag-row">' + tagsHtml + '</div>' : '') +
            (safeUrl ? '<a class="admin-project-link" href="' + esc(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(safeUrl) + ' ↗</a>' : '') +
          '</div>' +
          '<div class="admin-project-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-toggle-pf="' + esc(p.id) + '">' + (p.is_published ? 'Hide' : 'Publish') + '</button>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit-pf="' + esc(p.id) + '">Edit</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-pf="' + esc(p.id) + '">Delete</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    grid.querySelectorAll('[data-toggle-pf]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, async function () {
          var proj = state.projects.find(function (x) { return x.id === btn.dataset.togglePf; });
          if (!proj) return;
          var res = await state.client
            .from('portfolio_projects')
            .update({ is_published: !proj.is_published })
            .eq('id', proj.id);
          if (res.error) {
            showToast(res.error.message, 'error');
            return;
          }
          showToast(proj.is_published ? 'Product hidden from website' : 'Product published live', 'success');
          await loadAllData();
        });
      });
    });

    grid.querySelectorAll('[data-edit-pf]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var proj = state.projects.find(function (x) { return x.id === btn.dataset.editPf; });
        if (proj) openPortfolioModal(proj);
      });
    });

    grid.querySelectorAll('[data-del-pf]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var proj = state.projects.find(function (x) { return x.id === btn.dataset.delPf; });
        if (!proj) return;
        openConfirm(
          'Delete Product Card',
          'Are you sure you want to permanently delete "' + proj.title + '"?',
          'Delete Card',
          async function () {
            var res = await state.client.from('portfolio_projects').delete().eq('id', proj.id);
            if (res.error) {
              showToast(res.error.message, 'error');
              return;
            }
            await resequenceRemainingProjects(proj.id);
            showToast('Product card deleted', 'success');
            await loadAllData();
          }
        );
      });
    });
  }

  function formatSequentialCodeLabel(rawLabel, index) {
    var num = String(index + 1).padStart(2, '0');
    var label = String(rawLabel || 'APP / 01').trim();
    var slashIdx = label.indexOf('/');
    var prefix = slashIdx !== -1 ? label.slice(0, slashIdx).trim() : label.replace(/\d+$/, '').trim();
    return (prefix || 'APP') + ' / ' + num;
  }

  async function resequenceRemainingProjects(deletedId) {
    var remaining = state.projects.filter(function (x) { return x.id !== deletedId; });
    var updates = remaining.map(function (item, idx) {
      var nextCode = formatSequentialCodeLabel(item.code_label, idx);
      var nextOrder = idx + 1;
      if (item.code_label === nextCode && Number(item.sort_order) === nextOrder) {
        return Promise.resolve();
      }
      return state.client
        .from('portfolio_projects')
        .update({ code_label: nextCode, sort_order: nextOrder })
        .eq('id', item.id);
    });
    await Promise.all(updates);
  }

  var REQUIRED_PF_WIDTH = 764;
  var REQUIRED_PF_HEIGHT = 544;
  var MAX_PF_TITLE = 50;
  var MIN_PF_DESC = 20;
  var MAX_PF_DESC = 140;
  var ALLOWED_PF_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  var MAX_PF_FILE_BYTES = 5 * 1024 * 1024;

  function updatePortfolioDescCounter() {
    var counter = $('pfDescCount');
    var input = $('pfDescription');
    if (!counter || !input) return;
    var len = input.value.length;
    counter.textContent = len + ' / ' + MAX_PF_DESC;
    counter.classList.remove('is-warn', 'is-ok');
    if (len > 0 && len < MIN_PF_DESC) {
      counter.classList.add('is-warn');
    } else if (len >= MIN_PF_DESC && len <= MAX_PF_DESC) {
      counter.classList.add('is-ok');
    }
  }

  function setUploadZoneState(stateName, statusText, badgeText) {
    var zone = $('pfUploadZone');
    var statusEl = $('pfUploadStatus');
    var badgeEl = $('pfDimBadge');
    if (zone) {
      zone.classList.remove('is-valid', 'is-invalid');
      if (stateName === 'valid') zone.classList.add('is-valid');
      if (stateName === 'invalid') zone.classList.add('is-invalid');
    }
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (badgeEl && badgeText) badgeEl.textContent = badgeText;
  }

  function readImageDimensions(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = function () {
        reject(new Error('Could not load image to verify dimensions.'));
      };
      img.src = src;
    });
  }

  async function validateFileExactDimensions(file) {
    if (ALLOWED_PF_TYPES.indexOf(file.type) === -1) {
      throw new Error('Only PNG, JPG, or WebP images are allowed.');
    }
    if (file.size > MAX_PF_FILE_BYTES) {
      throw new Error('Image size must be 5 MB or less.');
    }
    var objectUrl = URL.createObjectURL(file);
    try {
      var dims = await readImageDimensions(objectUrl);
      if (dims.width !== REQUIRED_PF_WIDTH || dims.height !== REQUIRED_PF_HEIGHT) {
        throw new Error(
          'Rejected: Image is ' + dims.width + '×' + dims.height + ' px. Exact ' +
          REQUIRED_PF_WIDTH + '×' + REQUIRED_PF_HEIGHT + ' px is required.'
        );
      }
      return dims;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  function updatePortfolioPreview() {
    var title = $('pfTitle').value.trim() || 'Product Title';
    var code = $('pfCodeLabel').value.trim() || 'APP / 01';
    var cat = $('pfCategory').value.trim() || 'App Development';
    var badge = $('pfStatusBadge').value.trim() || 'Live';
    var desc = $('pfDescription').value.trim() || 'Your product summary will appear here.';
    var imgSrc = resolvePreviewImg($('pfImageUrl').value);

    $('pfLivePreview').innerHTML =
      '<div class="admin-project-card" style="pointer-events:none;">' +
        '<div class="admin-project-thumb">' +
          (imgSrc
            ? '<img src="' + esc(imgSrc) + '" alt="Preview">'
            : '<div class="preview-empty-art"><strong>764 × 544 px</strong><span>Upload or paste a 764×544 image</span></div>') +
        '</div>' +
        '<div class="admin-project-body">' +
          '<div style="font-family:var(--font-mono);font-size:0.7rem;letter-spacing:0.16em;color:var(--text-dim);margin-bottom:2px;">' + esc(code) + '</div>' +
          '<div class="admin-project-meta">' + esc(cat) + ' · ' + esc(badge) + '</div>' +
          '<h4>' + esc(title) + '</h4>' +
          '<p>' + esc(desc) + '</p>' +
          '<span style="margin-top:auto;padding-top:8px;font-family:var(--font-mono);font-size:0.74rem;color:var(--blue-300);">View Product ↗</span>' +
        '</div>' +
      '</div>';
  }

  function openPortfolioModal(proj) {
    $('portfolioModalTitle').textContent = proj ? 'Edit Product Card' : 'Add Product Card';
    $('pfId').value = proj ? proj.id : '';
    $('pfTitle').value = proj ? proj.title : '';
    $('pfCodeLabel').value = proj ? proj.code_label : 'APP / ' + String(state.projects.length + 1).padStart(2, '0');
    $('pfCategory').value = proj ? proj.category : 'App Development';
    $('pfStatusBadge').value = proj ? proj.status_badge : 'Live';
    $('pfProjectUrl').value = proj ? proj.project_url : '';
    $('pfDescription').value = proj ? proj.description : '';
    $('pfImageUrl').value = proj ? (proj.image_url || '') : '';
    $('pfArtTheme').value = proj ? (proj.art_theme || 'project-art-one') : 'project-art-one';
    $('pfPublished').checked = proj ? Boolean(proj.is_published) : true;
    $('pfFileInput').value = '';
    updatePortfolioDescCounter();
    if (proj && proj.image_url) {
      setUploadZoneState('valid', 'Current cover image loaded.', 'Required: 764 × 544 px · Verified');
    } else {
      setUploadZoneState('neutral', 'Drag & drop or choose a file. Any size other than 764 × 544 px will be rejected.', 'Required: 764 × 544 px · PNG / JPG / WebP');
    }
    updatePortfolioPreview();
    openModal('portfolioModal');
  }

  ['pfTitle', 'pfCodeLabel', 'pfCategory', 'pfStatusBadge', 'pfDescription', 'pfImageUrl'].forEach(function (id) {
    $(id).addEventListener('input', updatePortfolioPreview);
  });
  $('pfDescription').addEventListener('input', updatePortfolioDescCounter);

  $('pfImageUrl').addEventListener('change', async function () {
    var resolved = resolvePreviewImg($('pfImageUrl').value);
    if (!resolved) {
      setUploadZoneState('neutral', 'Drag & drop or choose a file. Any size other than 764 × 544 px will be rejected.', 'Required: 764 × 544 px · PNG / JPG / WebP');
      return;
    }
    try {
      var dims = await readImageDimensions(resolved);
      if (dims.width !== REQUIRED_PF_WIDTH || dims.height !== REQUIRED_PF_HEIGHT) {
        var errMsg = 'Rejected: Image is ' + dims.width + '×' + dims.height + ' px. Exact 764×544 px required.';
        setUploadZoneState('invalid', errMsg, 'Invalid Size: ' + dims.width + ' × ' + dims.height + ' px');
        showToast(errMsg, 'error');
      } else {
        setUploadZoneState('valid', 'Image dimensions verified!', '✓ Verified 764 × 544 px');
      }
    } catch (err) {
      setUploadZoneState('invalid', err.message, 'Image Check Failed');
    }
  });

  $('addPortfolioBtn').addEventListener('click', function () { openPortfolioModal(); });

  $('portfolioSearch').addEventListener('input', function (e) {
    state.filters.portfolioSearch = e.target.value;
    renderPortfolioGrid();
  });

  $('portfolioFilterPills').querySelectorAll('.pill-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('portfolioFilterPills').querySelectorAll('.pill-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      state.filters.portfolioStatus = btn.dataset.filter;
      renderPortfolioGrid();
    });
  });

  async function uploadMediaFile(file, folder) {
    if (!file) return '';
    var bucket = DB.getConfig().mediaBucket;
    var ext = (file.name.split('.').pop() || 'png').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
    var filePath = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    var res = await state.client.storage.from(bucket).upload(filePath, file, {
      cacheControl: '3600',
      upsert: false
    });
    if (res.error) throw res.error;
    var pub = state.client.storage.from(bucket).getPublicUrl(filePath);
    return pub.data.publicUrl;
  }

  $('pfPickFileBtn').addEventListener('click', function () { $('pfFileInput').click(); });

  async function handlePortfolioFile(file) {
    if (!file) return;
    setUploadZoneState('neutral', 'Checking image dimensions for ' + file.name + '...', 'Validating 764 × 544 px...');
    try {
      await validateFileExactDimensions(file);
      setUploadZoneState('neutral', 'Verified 764×544 px! Uploading to Supabase Storage...', 'Uploading...');
      var url = await uploadMediaFile(file, 'portfolio');
      $('pfImageUrl').value = url;
      setUploadZoneState('valid', 'Uploaded and verified (764 × 544 px)!', '✓ Verified 764 × 544 px');
      updatePortfolioPreview();
      showToast('764×544 px cover image uploaded!', 'success');
    } catch (err) {
      $('pfFileInput').value = '';
      setUploadZoneState('invalid', err.message || 'Invalid image.', 'Required: Exact 764 × 544 px');
      showToast(err.message || 'Image rejected.', 'error');
    }
  }

  $('pfFileInput').addEventListener('change', function (e) {
    if (e.target.files && e.target.files[0]) handlePortfolioFile(e.target.files[0]);
  });

  var pfZone = $('pfUploadZone');
  pfZone.addEventListener('dragover', function (e) { e.preventDefault(); pfZone.classList.add('is-dragover'); });
  pfZone.addEventListener('dragleave', function () { pfZone.classList.remove('is-dragover'); });
  pfZone.addEventListener('drop', function (e) {
    e.preventDefault();
    pfZone.classList.remove('is-dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handlePortfolioFile(e.dataTransfer.files[0]);
  });

  $('portfolioForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var id = $('pfId').value.trim();
    var title = $('pfTitle').value.trim();
    var desc = $('pfDescription').value.trim();
    var projectUrl = DB.sanitizeUrl($('pfProjectUrl').value, false);
    var rawImageUrl = $('pfImageUrl').value.trim();
    var resolvedImageUrl = resolvePreviewImg(rawImageUrl);

    if (!title || title.length > MAX_PF_TITLE) {
      showToast('Product title must be between 1 and ' + MAX_PF_TITLE + ' characters.', 'error');
      return;
    }
    if (!projectUrl) {
      showToast('Please enter a valid http/https Product URL.', 'error');
      return;
    }
    if (desc.length < MIN_PF_DESC || desc.length > MAX_PF_DESC) {
      showToast('Description must be between ' + MIN_PF_DESC + ' and ' + MAX_PF_DESC + ' characters.', 'error');
      return;
    }
    if (!rawImageUrl || !resolvedImageUrl) {
      setUploadZoneState('invalid', 'Please upload or enter a 764 × 544 px cover image.', 'Required: 764 × 544 px');
      showToast('Cover image (exact 764×544 px) is required.', 'error');
      return;
    }

    var btn = $('pfSaveBtn');
    btn.disabled = true;
    btn.textContent = 'Verifying & Saving...';

    try {
      var dims = await readImageDimensions(resolvedImageUrl);
      if (dims.width !== REQUIRED_PF_WIDTH || dims.height !== REQUIRED_PF_HEIGHT) {
        var sizeErr = 'Rejected: Image is ' + dims.width + '×' + dims.height + ' px. Exact 764×544 px is required.';
        setUploadZoneState('invalid', sizeErr, 'Invalid Size: ' + dims.width + ' × ' + dims.height + ' px');
        throw new Error(sizeErr);
      }

      var existingProj = id ? state.projects.find(function (x) { return x.id === id; }) : null;
      var maxSortOrder = state.projects.reduce(function (max, item) {
        var val = Number(item.sort_order) || 0;
        return val > max ? val : max;
      }, 0);
      var payload = {
        title: title,
        code_label: $('pfCodeLabel').value.trim() || 'APP / 01',
        category: $('pfCategory').value.trim() || 'App Development',
        status_badge: $('pfStatusBadge').value.trim() || 'Live',
        project_url: projectUrl,
        description: desc,
        tags: existingProj && Array.isArray(existingProj.tags) ? existingProj.tags : [],
        sort_order: existingProj ? (existingProj.sort_order || 0) : (maxSortOrder + 1),
        image_url: rawImageUrl,
        art_theme: $('pfArtTheme').value || 'project-art-one',
        is_published: $('pfPublished').checked
      };

      var res = id
        ? await state.client.from('portfolio_projects').update(payload).eq('id', id)
        : await state.client.from('portfolio_projects').insert([payload]);
      if (res.error) throw res.error;
      closeModal('portfolioModal');
      showToast(id ? 'Product card updated!' : 'Product card created!', 'success');
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Could not save product card.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Product Card';
    }
  });

  /* ========================================================================
     BLOGS CRUD + IMAGE UPLOAD + MARKDOWN PREVIEW
     ======================================================================== */
  function renderBlogTable() {
    var tbody = $('blogTableBody');
    var q = state.filters.blogSearch.toLowerCase();
    var cat = state.filters.blogCategory;
    var status = state.filters.blogStatus;

    var items = state.blogs.filter(function (b) {
      if (cat !== 'all' && b.category !== cat) return false;
      if (status === 'published' && !b.is_published) return false;
      if (status === 'draft' && b.is_published) return false;
      if (status === 'featured' && !b.is_featured) return false;
      if (!q) return true;
      return [b.title, b.slug, b.author_name, b.excerpt, b.category].join(' ').toLowerCase().indexOf(q) !== -1;
    });

    if (!items.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" style="text-align:center;padding:38px;color:var(--text-dim);">No blog articles match your current filter.</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(function (b) {
      return (
        '<tr>' +
          '<td>' +
            '<div class="blog-row-title">' +
              '<strong>' + esc(b.title) + '</strong>' +
              '<span>/' + esc(b.slug) + ' · ' + esc(b.author_name) + ' · ' + esc(b.read_time) + '</span>' +
            '</div>' +
          '</td>' +
          '<td><span class="badge badge-neutral" style="text-transform:capitalize;">' + esc(b.category) + '</span></td>' +
          '<td style="font-family:var(--font-mono);font-size:0.8rem;color:var(--text-dim);">' + esc(DB.formatDate(b.published_date)) + '</td>' +
          '<td>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<span class="badge ' + (b.is_published ? 'badge-success' : 'badge-pending') + '">' + (b.is_published ? 'Published' : 'Draft') + '</span>' +
              (b.is_featured ? '<span class="badge badge-info">Featured</span>' : '') +
              (b.is_carousel ? '<span class="badge badge-neutral">Carousel</span>' : '') +
            '</div>' +
          '</td>' +
          '<td>' +
            '<div class="table-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-view-bl="' + esc(b.id) + '">Preview</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-toggle-bl="' + esc(b.id) + '">' + (b.is_published ? 'Unpublish' : 'Publish') + '</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit-bl="' + esc(b.id) + '">Edit</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-bl="' + esc(b.id) + '">Delete</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('[data-view-bl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var post = state.blogs.find(function (x) { return x.id === btn.dataset.viewBl; });
        if (!post) return;
        $('blogViewTitle').textContent = post.title;
        var cover = DB.sanitizeUrl(post.cover_image_url, true);
        var coverSrc = cover && /^assets\//i.test(cover) ? '/' + cover : cover;
        $('blogViewContent').innerHTML =
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<span class="badge badge-info" style="text-transform:uppercase;">' + esc(post.category) + '</span>' +
            '<span class="badge ' + (post.is_published ? 'badge-success' : 'badge-pending') + '">' + (post.is_published ? 'Published' : 'Draft') + '</span>' +
          '</div>' +
          '<h2 style="margin-top:0;">' + esc(post.title) + '</h2>' +
          '<div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:14px;">By ' + esc(post.author_name || 'Innovexa Team') + ' · ' + esc(post.read_time || '5 min read') + ' · ' + esc(DB.formatDate(post.published_date)) + '</div>' +
          (coverSrc ? '<img src="' + esc(coverSrc) + '" alt="' + esc(post.title) + '" style="width:100%;max-height:280px;object-fit:cover;border-radius:12px;margin-bottom:16px;">' : '') +
          renderSimpleMarkdown(post.content || post.excerpt);
        openModal('blogViewModal');
      });
    });

    tbody.querySelectorAll('[data-toggle-bl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, async function () {
          var post = state.blogs.find(function (x) { return x.id === btn.dataset.toggleBl; });
          if (!post) return;
          var res = await state.client
            .from('blog_posts')
            .update({ is_published: !post.is_published })
            .eq('id', post.id);
          if (res.error) {
            showToast(res.error.message, 'error');
            return;
          }
          showToast(post.is_published ? 'Moved to drafts' : 'Article published live!', 'success');
          await loadAllData();
        });
      });
    });

    tbody.querySelectorAll('[data-edit-bl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var post = state.blogs.find(function (x) { return x.id === btn.dataset.editBl; });
        if (post) openBlogModal(post);
      });
    });

    tbody.querySelectorAll('[data-del-bl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var post = state.blogs.find(function (x) { return x.id === btn.dataset.delBl; });
        if (!post) return;
        openConfirm(
          'Delete Blog Article',
          'Permanently delete "' + post.title + '"?',
          'Delete Article',
          async function () {
            var res = await state.client.from('blog_posts').delete().eq('id', post.id);
            if (res.error) {
              showToast(res.error.message, 'error');
              return;
            }
            showToast('Blog article deleted', 'success');
            await loadAllData();
          }
        );
      });
    });
  }

  function setBlogEditorMode(mode) {
    var isPreview = mode === 'preview';
    $('blWriteModeBtn').classList.toggle('active', !isPreview);
    $('blPreviewModeBtn').classList.toggle('active', isPreview);
    $('blWriteWrap').hidden = isPreview;
    $('blPreviewWrap').hidden = !isPreview;
    if (isPreview) {
      $('blPreviewWrap').innerHTML =
        '<div class="badge badge-info" style="margin-bottom:8px;text-transform:uppercase;">' + esc($('blCategory').value) + '</div>' +
        '<h2 style="margin-top:0;">' + esc($('blTitle').value || 'Article Title') + '</h2>' +
        renderSimpleMarkdown($('blContent').value);
    }
  }

  $('blWriteModeBtn').addEventListener('click', function () { setBlogEditorMode('write'); });
  $('blPreviewModeBtn').addEventListener('click', function () { setBlogEditorMode('preview'); });

  document.querySelectorAll('[data-md]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ta = $('blContent');
      var snippet = btn.getAttribute('data-md');
      var start = ta.selectionStart || 0;
      var end = ta.selectionEnd || 0;
      ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + snippet.length;
    });
  });

  var slugManuallyEdited = false;
  $('blTitle').addEventListener('input', function () {
    if (!$('blId').value && !slugManuallyEdited) {
      $('blSlug').value = DB.slugify($('blTitle').value);
    }
  });
  $('blSlug').addEventListener('input', function () {
    slugManuallyEdited = true;
  });

  function openBlogModal(post) {
    slugManuallyEdited = Boolean(post);
    $('blogModalTitle').textContent = post ? 'Edit Blog Article' : 'New Blog Article';
    $('blId').value = post ? post.id : '';
    $('blTitle').value = post ? post.title : '';
    $('blSlug').value = post ? post.slug : '';
    $('blCategory').value = post ? post.category : 'engineering';
    $('blAuthor').value = post ? (post.author_name || 'Innovexa Team') : 'Innovexa Team';
    $('blReadTime').value = post ? (post.read_time || '5 min read') : '5 min read';
    $('blDate').value = post && post.published_date ? post.published_date : new Date().toISOString().slice(0, 10);
    $('blExcerpt').value = post ? post.excerpt : '';
    $('blCoverUrl').value = post ? (post.cover_image_url || '') : '';
    $('blVisualTheme').value = post ? (post.visual_theme || 'image-engineering') : 'image-engineering';
    $('blContent').value = post ? post.content : '';
    $('blPublished').checked = post ? Boolean(post.is_published) : true;
    $('blFeatured').checked = post ? Boolean(post.is_featured) : false;
    $('blCarousel').checked = post ? Boolean(post.is_carousel) : false;
    $('blFileInput').value = '';
    setBlogEditorMode('write');
    openModal('blogModal');
  }

  $('addBlogBtn').addEventListener('click', function () { openBlogModal(); });

  $('blPickFileBtn').addEventListener('click', function () { $('blFileInput').click(); });
  $('blFileInput').addEventListener('change', async function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      var url = await uploadMediaFile(file, 'blog');
      $('blCoverUrl').value = url;
      showToast('Blog cover uploaded!', 'success');
    } catch (err) {
      showToast('Upload failed: ' + (err.message || err), 'error');
    }
  });

  $('blogSearch').addEventListener('input', function (e) {
    state.filters.blogSearch = e.target.value;
    renderBlogTable();
  });

  $('blogCategoryFilter').addEventListener('change', function (e) {
    state.filters.blogCategory = e.target.value;
    renderBlogTable();
  });

  $('blogStatusPills').querySelectorAll('.pill-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('blogStatusPills').querySelectorAll('.pill-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      state.filters.blogStatus = btn.dataset.filter;
      renderBlogTable();
    });
  });

  $('blogForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var id = $('blId').value.trim();
    var title = $('blTitle').value.trim();
    var excerpt = $('blExcerpt').value.trim();
    var content = $('blContent').value.trim();
    var slug = DB.slugify($('blSlug').value.trim() || title);
    if (!title || !slug) {
      showToast('Please provide a valid title/slug.', 'error');
      return;
    }
    if (!excerpt || !content) {
      showToast('Please provide both an excerpt and full article content.', 'error');
      return;
    }

    var payload = {
      title: title,
      slug: slug,
      category: $('blCategory').value,
      author_name: $('blAuthor').value.trim() || 'Innovexa Team',
      read_time: $('blReadTime').value.trim() || '5 min read',
      published_date: $('blDate').value || new Date().toISOString().slice(0, 10),
      excerpt: excerpt,
      cover_image_url: $('blCoverUrl').value.trim() || null,
      visual_theme: $('blVisualTheme').value || 'image-engineering',
      content: content,
      is_published: $('blPublished').checked,
      is_featured: $('blFeatured').checked,
      is_carousel: $('blCarousel').checked
    };

    var btn = $('blSaveBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      if (payload.is_featured) {
        var unsetQuery = state.client.from('blog_posts').update({ is_featured: false }).eq('is_featured', true);
        if (id) unsetQuery = unsetQuery.neq('id', id);
        var unsetRes = await unsetQuery;
        if (unsetRes.error) throw unsetRes.error;
      }
      var res = id
        ? await state.client.from('blog_posts').update(payload).eq('id', id)
        : await state.client.from('blog_posts').insert([payload]);
      if (res.error) throw res.error;
      closeModal('blogModal');
      showToast(id ? 'Blog article updated!' : 'Blog article saved!', 'success');
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Could not save blog article.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Blog Post';
    }
  });

  /* ========================================================================
     REVIEWS MODERATION (Pending -> Approve / Reject -> Official Website)
     ======================================================================== */
  async function updateReviewStatus(id, newStatus) {
    var res = await state.client
      .from('reviews')
      .update({
        status: newStatus,
        reviewed_at: new Date().toISOString()
      })
      .eq('id', id);

    if (res.error) {
      showToast(res.error.message, 'error');
      return;
    }
    var msg = newStatus === 'approved'
      ? 'Review approved and now live on the website!'
      : newStatus === 'rejected'
        ? 'Review moved to rejected.'
        : 'Review moved back to pending.';
    showToast(msg, 'success');
    await loadAllData();
  }

  function renderReviewsList() {
    syncReviewToolbarCategoryFilter();
    var container = $('reviewsAdminList');
    var status = state.filters.reviewStatus;
    var ratingFilter = state.filters.reviewRating;
    var categoryFilter = state.filters.reviewCategory;
    var q = state.filters.reviewSearch.toLowerCase();

    var items = state.reviews.filter(function (r) {
      if (status !== 'all' && r.status !== status) return false;
      if (categoryFilter === 'client-only' && r.service_type === 'Student Review') return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'client-only' && r.service_type !== categoryFilter) return false;
      if (ratingFilter === '5' && Number(r.rating) !== 5) return false;
      if (ratingFilter === '4' && Number(r.rating) !== 4) return false;
      if (ratingFilter === 'low' && Number(r.rating) > 3) return false;
      if (!q) return true;
      return [r.reviewer_name, r.reviewer_role, r.company, r.service_type, r.review_text, r.reviewer_email]
        .join(' ')
        .toLowerCase()
        .indexOf(q) !== -1;
    });

    if (!items.length) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<h4>No ' + esc(status === 'all' ? '' : status + ' ') + 'reviews</h4>' +
          '<p>Client reviews submitted on <code>reviews.html</code> arrive here as Pending until you approve them.</p>' +
        '</div>';
      return;
    }

    container.innerHTML = items.map(function (r) {
      var initials = (r.reviewer_name || 'C').split(/\s+/).slice(0, 2).map(function (s) { return s[0] || ''; }).join('').toUpperCase();
      var badgeClass = r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-pending';
      var stars = '★'.repeat(r.rating || 5) + '☆'.repeat(5 - (r.rating || 5));

      var displayRole = String(r.reviewer_role || 'Client').replace(/\s*,\s*/g, ', ').trim();
      var displayCompany = String(r.company || '').replace(/\s*,\s*/g, ', ').trim();

      return (
        '<article class="review-mod-card ' + (r.status === 'pending' ? 'is-pending' : '') + '">' +
          '<div class="review-mod-head">' +
            '<div class="reviewer-id">' +
              '<div class="reviewer-avatar">' + esc(initials) + '</div>' +
              '<div>' +
                '<strong>' + esc(r.reviewer_name) + '</strong>' +
                '<span>' + esc(displayRole) + (displayCompany ? ' · ' + esc(displayCompany) : '') + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="review-badges">' +
              '<span class="stars-display" aria-label="' + esc(r.rating) + ' out of 5 stars">' + stars + '</span>' +
              '<span class="badge ' + (r.service_type === 'Student Review' ? 'badge-student' : 'badge-neutral') + '">' + esc(r.service_type) + '</span>' +
              (r.is_featured ? '<span class="badge badge-info">Featured</span>' : '') +
              '<span class="badge ' + badgeClass + '" style="text-transform:capitalize;">' + esc(r.status) + '</span>' +
            '</div>' +
          '</div>' +

          '<blockquote class="review-mod-quote">“' + esc(r.review_text) + '”</blockquote>' +

          '<div class="review-mod-footer">' +
            '<div class="review-private-meta">' +
              '<span>Submitted: ' + esc(DB.formatDate(r.created_at)) + '</span>' +
              (r.reviewer_email ? '<span>Private Email: ' + esc(r.reviewer_email) + '</span>' : '') +
              (r.admin_notes ? '<span>Note: ' + esc(r.admin_notes) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              (r.status !== 'approved'
                ? '<button type="button" class="btn btn-success btn-sm" data-approve-rv="' + esc(r.id) + '">✓ Approve &amp; Publish</button>'
                : '<button type="button" class="btn btn-warn btn-sm" data-unapprove-rv="' + esc(r.id) + '">Move to Pending</button>') +
              (r.status !== 'rejected'
                ? '<button type="button" class="btn btn-secondary btn-sm" data-reject-rv="' + esc(r.id) + '">Reject</button>'
                : '') +
              '<button type="button" class="btn btn-secondary btn-sm" data-feature-rv="' + esc(r.id) + '">' + (r.is_featured ? 'Unfeature' : 'Feature') + '</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit-rv="' + esc(r.id) + '">Edit</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del-rv="' + esc(r.id) + '">Delete</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    container.querySelectorAll('[data-approve-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, function () { return updateReviewStatus(btn.dataset.approveRv, 'approved'); });
      });
    });
    container.querySelectorAll('[data-unapprove-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, function () { return updateReviewStatus(btn.dataset.unapproveRv, 'pending'); });
      });
    });
    container.querySelectorAll('[data-reject-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, function () { return updateReviewStatus(btn.dataset.rejectRv, 'rejected'); });
      });
    });
    container.querySelectorAll('[data-feature-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, async function () {
          var rv = state.reviews.find(function (x) { return x.id === btn.dataset.featureRv; });
          if (!rv) return;
          var res = await state.client.from('reviews').update({ is_featured: !rv.is_featured }).eq('id', rv.id);
          if (res.error) { showToast(res.error.message, 'error'); return; }
          showToast(rv.is_featured ? 'Removed from featured' : 'Review marked as featured', 'success');
          await loadAllData();
        });
      });
    });
    container.querySelectorAll('[data-edit-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rv = state.reviews.find(function (x) { return x.id === btn.dataset.editRv; });
        if (rv) openReviewModal(rv);
      });
    });
    container.querySelectorAll('[data-del-rv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rv = state.reviews.find(function (x) { return x.id === btn.dataset.delRv; });
        if (!rv) return;
        openConfirm(
          'Delete Review',
          'Permanently delete the review by "' + rv.reviewer_name + '"?',
          'Delete Review',
          async function () {
            var res = await state.client.from('reviews').delete().eq('id', rv.id);
            if (res.error) { showToast(res.error.message, 'error'); return; }
            showToast('Review deleted', 'success');
            await loadAllData();
          }
        );
      });
    });
  }

  var MAX_RV_NAME = 50;
  var MIN_RV_TEXT = 15;
  var MAX_RV_TEXT = 220;

  var BASE_REVIEW_SERVICES = [
    'Student Review',
    'Product & Web',
    'App Development',
    'Web Development',
    'UI/UX Design',
    'AI & Automation',
    'Shopify / E-commerce'
  ];

  var REVIEW_ROLE_PRESETS = [
    { title: 'Course Student', group: 'Student' },
    { title: 'Web Development Student', group: 'Student' },
    { title: 'App Development Student', group: 'Student' },
    { title: 'AI & Automation Student', group: 'Student' },
    { title: 'UI/UX Design Student', group: 'Student' },
    { title: 'E-Commerce & Shopify Student', group: 'Student' },
    { title: 'Digital Marketing Student', group: 'Student' },
    { title: 'Alumni / Graduate', group: 'Student' },
    { title: 'Founder & CEO', group: 'Client' },
    { title: 'Co-Founder', group: 'Client' },
    { title: 'Product Lead', group: 'Client' },
    { title: 'Project Manager', group: 'Client' },
    { title: 'Operations Director', group: 'Client' },
    { title: 'CTO / Tech Lead', group: 'Client' },
    { title: 'Marketing Manager', group: 'Client' },
    { title: 'Business Owner', group: 'Client' },
    { title: 'Verified Client', group: 'Client' }
  ];

  var activeRvRoleTab = 'All';
  var rvServiceManualOverride = false;

  function getAllReviewServices() {
    var seen = {};
    var list = [];
    BASE_REVIEW_SERVICES.forEach(function (svc) {
      seen[svc.toLowerCase()] = true;
      list.push(svc);
    });
    state.reviews.forEach(function (r) {
      var svc = String(r.service_type || '').trim();
      if (svc && !seen[svc.toLowerCase()]) {
        seen[svc.toLowerCase()] = true;
        list.push(svc);
      }
    });
    return list;
  }

  function getAllReviewRoleEntries() {
    var seen = {};
    var list = [];
    REVIEW_ROLE_PRESETS.forEach(function (item) {
      seen[item.title.toLowerCase()] = true;
      list.push({ title: item.title, group: item.group });
    });
    state.reviews.forEach(function (r) {
      var title = String(r.reviewer_role || '').trim();
      if (title && !seen[title.toLowerCase()]) {
        seen[title.toLowerCase()] = true;
        var grp = String(r.service_type || '').trim() === 'Student Review' ? 'Student' : 'Client';
        list.push({ title: title, group: grp, isCustomSaved: true });
      }
    });
    return list;
  }

  function syncReviewToolbarCategoryFilter() {
    var sel = $('reviewCategoryFilter');
    if (!sel) return;
    var current = state.filters.reviewCategory || 'all';
    var services = getAllReviewServices().filter(function (s) { return s !== 'Student Review'; });
    sel.innerHTML =
      '<option value="all">All Categories</option>' +
      '<option value="Student Review">Student Reviews</option>' +
      '<option value="client-only">Client Reviews Only</option>' +
      services.map(function (s) {
        return '<option value="' + esc(s) + '">' + esc(s) + '</option>';
      }).join('');
    var validValues = ['all', 'Student Review', 'client-only'].concat(services);
    sel.value = validValues.indexOf(current) !== -1 ? current : 'all';
  }

  function syncReviewRoleTabs() {
    var tabs = $('rvRoleTabs');
    if (!tabs) return;
    var tabNames = ['All', 'Student', 'Client'];
    tabs.innerHTML = tabNames.map(function (name) {
      var active = activeRvRoleTab === name;
      return '<button type="button" class="pro-select-tab' + (active ? ' is-active' : '') + '" data-rv-role-tab="' + esc(name) + '">' + esc(name) + '</button>';
    }).join('');
  }

  function renderReviewRoleOptions() {
    var container = $('rvRoleOptions');
    var currentVal = $('rvRole') ? $('rvRole').value.trim() : '';
    var isCustom = typeof rvRoleSelect !== 'undefined' && rvRoleSelect.isCustom();
    if (!container) return;

    var allEntries = getAllReviewRoleEntries();
    var groups = { Student: [], Client: [] };
    allEntries.forEach(function (opt) {
      if (activeRvRoleTab !== 'All' && opt.group !== activeRvRoleTab) return;
      if (!groups[opt.group]) groups[opt.group] = [];
      groups[opt.group].push(opt.title);
    });

    var listHtml = ['Student', 'Client'].map(function (groupName) {
      var itemsList = groups[groupName] || [];
      if (!itemsList.length) return '';
      var labelText = groupName === 'Student' ? 'Student (Main)' : 'Client & Business';
      var header = activeRvRoleTab === 'All'
        ? '<div class="pro-select-group-label">' + esc(labelText) + '</div>'
        : '';
      var items = itemsList.map(function (roleName) {
        var selected = !isCustom && Boolean(currentVal) && roleName === currentVal;
        return (
          '<button type="button" class="pro-select-option' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-rv-role-value="' + esc(roleName) + '">' +
            '<span>' + esc(roleName) + '</span>' +
            (selected ? '<span class="pro-select-check">✓</span>' : '') +
          '</button>'
        );
      }).join('');
      return header + items;
    }).join('');

    if (!listHtml) {
      listHtml = '<div class="pro-select-empty">No preset roles here — choose Other below.</div>';
    }

    var otherOption =
      '<div class="pro-select-other-divider"></div>' +
      '<button type="button" class="pro-select-option pro-select-option--other" role="option" data-rv-role-other="1">' +
        '<span>Other</span>' +
        '<span class="pro-select-check">+</span>' +
      '</button>';

    container.innerHTML = listHtml + otherOption;
    container.scrollTop = 0;
  }

  function renderReviewServiceOptions() {
    var container = $('rvServiceOptions');
    var currentVal = $('rvService') ? $('rvService').value.trim() : '';
    var isCustom = typeof rvServiceSelect !== 'undefined' && rvServiceSelect.isCustom();
    if (!container) return;

    var allServices = getAllReviewServices();
    var listHtml = allServices.map(function (svcName) {
      var selected = !isCustom && Boolean(currentVal) && svcName === currentVal;
      var displayName = svcName === 'Student Review' ? 'Student Review (Courses)' : svcName;
      return (
        '<button type="button" class="pro-select-option' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-rv-service-value="' + esc(svcName) + '">' +
          '<span>' + esc(displayName) + '</span>' +
          (selected ? '<span class="pro-select-check">✓</span>' : '') +
        '</button>'
      );
    }).join('');

    var otherOption =
      '<div class="pro-select-other-divider"></div>' +
      '<button type="button" class="pro-select-option pro-select-option--other" role="option" data-rv-service-other="1">' +
        '<span>Other</span>' +
        '<span class="pro-select-check">+</span>' +
      '</button>';

    container.innerHTML = listHtml + otherOption;
    container.scrollTop = 0;
  }

  function syncAdminReviewPlaceholders() {
    var svcEl = $('rvService');
    var compEl = $('rvCompany');
    if (!svcEl || !compEl) return;
    var isStudent = svcEl.value.trim().toLowerCase() === 'student review';
    compEl.placeholder = isStudent ? 'Batch (e.g. Batch 2026)' : 'Optional';
  }

  var rvRoleSelect = createProSelect({
    dropdownId: 'rvRoleDropdown',
    inputId: 'rvRole',
    toggleId: 'rvRoleToggle',
    menuId: 'rvRoleMenu',
    optionsId: 'rvRoleOptions',
    valueAttr: 'data-rv-role-value',
    otherAttr: 'data-rv-role-other',
    selectPlaceholder: 'Select role...',
    customPlaceholder: 'Type custom role...',
    onBeforeOpen: syncReviewRoleTabs,
    renderOptions: renderReviewRoleOptions,
    onSelectOption: function (val) {
      rvRoleSelect.setMode('select', val);
      renderReviewRoleOptions();
      if (!rvServiceManualOverride && !rvServiceSelect.isCustom()) {
        var match = getAllReviewRoleEntries().find(function (opt) { return opt.title === val; });
        if (match && match.group === 'Student') {
          rvServiceSelect.setMode('select', 'Student Review');
          renderReviewServiceOptions();
          syncAdminReviewPlaceholders();
        } else if (match && match.group === 'Client' && $('rvService') && $('rvService').value === 'Student Review') {
          rvServiceSelect.setMode('select', '');
          renderReviewServiceOptions();
          syncAdminReviewPlaceholders();
        }
      }
    }
  });

  var rvServiceSelect = createProSelect({
    dropdownId: 'rvServiceDropdown',
    inputId: 'rvService',
    toggleId: 'rvServiceToggle',
    menuId: 'rvServiceMenu',
    optionsId: 'rvServiceOptions',
    valueAttr: 'data-rv-service-value',
    otherAttr: 'data-rv-service-other',
    selectPlaceholder: 'Select category...',
    customPlaceholder: 'Type custom category...',
    renderOptions: renderReviewServiceOptions,
    onSelectOption: function (val) {
      rvServiceManualOverride = true;
      rvServiceSelect.setMode('select', val);
      renderReviewServiceOptions();
      syncAdminReviewPlaceholders();
    },
    onSelectOther: function () {
      rvServiceManualOverride = true;
      syncAdminReviewPlaceholders();
    },
    onInput: function () {
      rvServiceManualOverride = true;
      syncAdminReviewPlaceholders();
    }
  });

  if ($('rvRoleTabs')) {
    $('rvRoleTabs').addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-rv-role-tab]');
      if (!tabBtn) return;
      e.stopPropagation();
      activeRvRoleTab = tabBtn.getAttribute('data-rv-role-tab') || 'All';
      syncReviewRoleTabs();
      renderReviewRoleOptions();
    });
  }

  function updateReviewTextCounter() {
    var counter = $('rvTextCount');
    var input = $('rvText');
    if (!counter || !input) return;
    var len = input.value.length;
    counter.textContent = len + ' / ' + MAX_RV_TEXT;
    counter.classList.remove('is-warn', 'is-ok');
    if (len > 0 && len < MIN_RV_TEXT) {
      counter.classList.add('is-warn');
    } else if (len >= MIN_RV_TEXT && len <= MAX_RV_TEXT) {
      counter.classList.add('is-ok');
    }
  }

  function openReviewModal(rv) {
    $('reviewModalTitle').textContent = rv ? 'Edit / Moderate Review' : 'Add Verified Review';
    $('rvId').value = rv ? rv.id : '';
    $('rvName').value = rv ? rv.reviewer_name : '';

    activeRvRoleTab = 'All';
    syncReviewRoleTabs();
    if (rv) {
      var initialRole = String(rv.reviewer_role || '').trim();
      var initialService = String(rv.service_type || '').trim();
      var presetRole = REVIEW_ROLE_PRESETS.find(function (p) { return p.title === initialRole; });
      var isPresetService = Boolean(initialService) && BASE_REVIEW_SERVICES.indexOf(initialService) !== -1;

      if (!initialRole || presetRole) {
        rvRoleSelect.setMode('select', initialRole);
      } else {
        rvRoleSelect.setMode('other', initialRole, { focus: false });
      }

      if (!initialService || isPresetService) {
        rvServiceSelect.setMode('select', initialService);
      } else {
        rvServiceSelect.setMode('other', initialService, { focus: false });
      }

      rvServiceManualOverride = Boolean(initialService) && !(presetRole && presetRole.group === 'Student' && initialService === 'Student Review');
    } else {
      rvRoleSelect.setMode('select', '');
      rvServiceSelect.setMode('select', '');
      rvServiceManualOverride = false;
    }
    closeAllProSelects();

    $('rvCompany').value = rv ? (rv.company || '') : '';
    $('rvRating').value = rv ? String(rv.rating || 5) : '5';
    $('rvText').value = rv ? rv.review_text : '';
    $('rvStatus').value = rv ? rv.status : 'approved';
    $('rvEmail').value = rv ? (rv.reviewer_email || '') : '';
    $('rvNotes').value = rv ? (rv.admin_notes || '') : '';
    $('rvFeatured').checked = rv ? Boolean(rv.is_featured) : false;
    syncAdminReviewPlaceholders();
    updateReviewTextCounter();
    openModal('reviewModal');
  }

  $('rvText').addEventListener('input', updateReviewTextCounter);

  $('addReviewBtn').addEventListener('click', function () { openReviewModal(); });

  $('reviewStatusPills').querySelectorAll('.pill-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('reviewStatusPills').querySelectorAll('.pill-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      state.filters.reviewStatus = btn.dataset.status;
      renderReviewsList();
    });
  });

  $('reviewSearch').addEventListener('input', function (e) {
    state.filters.reviewSearch = e.target.value;
    renderReviewsList();
  });

  $('reviewCategoryFilter').addEventListener('change', function (e) {
    state.filters.reviewCategory = e.target.value;
    renderReviewsList();
  });

  $('reviewRatingFilter').addEventListener('change', function (e) {
    state.filters.reviewRating = e.target.value;
    renderReviewsList();
  });

  $('reviewForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var id = $('rvId').value.trim();
    var reviewerName = $('rvName').value.trim();
    var rawRole = $('rvRole').value.trim();
    var selectedService = $('rvService').value.trim();
    var reviewText = $('rvText').value.trim();
    if (reviewerName.length < 2 || reviewerName.length > MAX_RV_NAME) {
      showToast('Client name must be between 2 and ' + MAX_RV_NAME + ' characters.', 'error');
      return;
    }
    if (rawRole.length > 40) {
      rvRoleSelect.setInvalid(true);
      rvRoleSelect.focus();
      showToast('Role must be 40 characters or less.', 'error');
      return;
    }
    if (!selectedService || selectedService.length > 36) {
      rvServiceSelect.setInvalid(true);
      if (!rvServiceSelect.isCustom()) rvServiceSelect.open();
      rvServiceSelect.focus();
      showToast('Please select or write a valid category / service (max 36 chars).', 'error');
      return;
    }
    if (reviewText.length < MIN_RV_TEXT || reviewText.length > MAX_RV_TEXT) {
      showToast('Review message must be between ' + MIN_RV_TEXT + ' and ' + MAX_RV_TEXT + ' characters.', 'error');
      return;
    }
    var status = $('rvStatus').value;
    var defaultRole = selectedService === 'Student Review' ? 'Course Student' : 'Client';
    var payload = {
      reviewer_name: reviewerName,
      reviewer_role: rawRole || defaultRole,
      company: $('rvCompany').value.trim() || null,
      service_type: selectedService,
      rating: parseInt($('rvRating').value, 10) || 5,
      review_text: reviewText,
      status: status,
      reviewer_email: $('rvEmail').value.trim() || null,
      admin_notes: $('rvNotes').value.trim() || null,
      is_featured: $('rvFeatured').checked,
      reviewed_at: status === 'pending' ? null : new Date().toISOString()
    };

    var btn = $('rvSaveBtn');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      var res = id
        ? await state.client.from('reviews').update(payload).eq('id', id)
        : await state.client.from('reviews').insert([payload]);
      if (res.error) throw res.error;
      closeModal('reviewModal');
      showToast(id ? 'Review updated!' : 'Review added!', 'success');
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Could not save review.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Review';
    }
  });

  /* ========================================================================
     TEAM MEMBERS CRUD + PHOTO NORMALIZATION + LIVE PREVIEW
     ======================================================================== */
  var MAX_TM_NAME = 42;
  var MAX_TM_BIO = 120;
  var TEAM_ROLE_DEPT_MAP = {
    'Web & App Development Lead': 'Web & App',
    'Full-Stack Web Developer': 'Web & App',
    'Frontend Developer': 'Web & App',
    'Backend & API Developer': 'Web & App',
    'Mobile App Developer (Android & iOS)': 'Web & App',
    'Flutter App Developer': 'Web & App',
    'E-Commerce Solutions Lead': 'E-Commerce',
    'Shopify & WooCommerce Developer': 'E-Commerce',
    'E-Commerce Growth Manager': 'E-Commerce',
    'Digital Marketing Lead': 'Digital Marketing',
    'SEO & Performance Marketing Specialist': 'Digital Marketing',
    'Social Media & Paid Ads Strategist': 'Digital Marketing',
    'Content & Brand Marketing Specialist': 'Digital Marketing',
    'UI/UX Product Designer': 'AI, Cloud & Design',
    'AI & Automation Engineer': 'AI, Cloud & Design',
    'Cloud & DevOps Engineer': 'AI, Cloud & Design',
    'QA & Software Testing Engineer': 'AI, Cloud & Design',
    'Founder & CEO': 'Leadership',
    'CTO & Principal Systems Architect': 'Leadership',
    'Project & Delivery Manager': 'Leadership'
  };

  function getTeamInitials(name) {
    var parts = String(name || 'IT').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return ((parts[0][0] || '') + (parts[parts.length - 1][0] || '')).toUpperCase();
  }

  function buildProfessionalEmailFromName(fullName) {
    var words = String(fullName || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) return 'member@innovexa.com';
    if (words.length === 1) return words[0] + '@innovexa.com';
    return words[0].charAt(0) + '.' + words[words.length - 1] + '@innovexa.com';
  }

  var BASE_DEPARTMENTS = ['Web & App', 'E-Commerce', 'Digital Marketing', 'AI, Cloud & Design', 'Leadership'];
  var activeRoleTab = 'All';

  function getAllDepartments() {
    var seen = {};
    var list = [];
    BASE_DEPARTMENTS.forEach(function (d) {
      seen[d] = true;
      list.push(d);
    });
    state.team.forEach(function (m) {
      var d = String(m.department || '').trim();
      if (d && !seen[d]) {
        seen[d] = true;
        list.push(d);
      }
    });
    return list;
  }

  function getAllRoleEntries() {
    var seen = {};
    var list = [];
    Object.keys(TEAM_ROLE_DEPT_MAP).forEach(function (title) {
      seen[title.toLowerCase()] = true;
      list.push({ title: title, department: TEAM_ROLE_DEPT_MAP[title] });
    });
    state.team.forEach(function (m) {
      var title = String(m.role_title || '').trim();
      var dept = String(m.department || '').trim() || 'Web & App';
      if (title && !seen[title.toLowerCase()]) {
        seen[title.toLowerCase()] = true;
        list.push({ title: title, department: dept, isCustomSaved: true });
      }
    });
    return list;
  }

  function syncTeamToolbarDepartmentFilter() {
    var sel = $('teamDepartmentFilter');
    if (!sel) return;
    var current = state.filters.teamDepartment || 'all';
    var depts = getAllDepartments();
    sel.innerHTML =
      '<option value="all">All Practices</option>' +
      depts.map(function (d) {
        return '<option value="' + esc(d) + '">' + esc(d) + '</option>';
      }).join('');
    sel.value = depts.indexOf(current) !== -1 || current === 'all' ? current : 'all';
  }

  function syncRoleCategoryTabs() {
    var tabs = $('tmRoleTabs');
    if (!tabs) return;
    var depts = getAllDepartments();
    var shortLabel = {
      'Web & App': 'Web & App',
      'E-Commerce': 'E-Com',
      'Digital Marketing': 'Marketing',
      'AI, Cloud & Design': 'AI/Design',
      'Leadership': 'Lead'
    };
    tabs.innerHTML =
      '<button type="button" class="pro-select-tab' + (activeRoleTab === 'All' ? ' is-active' : '') + '" data-role-tab="All">All</button>' +
      depts.map(function (d) {
        var label = shortLabel[d] || d;
        return '<button type="button" class="pro-select-tab' + (activeRoleTab === d ? ' is-active' : '') + '" data-role-tab="' + esc(d) + '">' + esc(label) + '</button>';
      }).join('');
  }

  var deptManualOverride = false;

  function renderRoleDropdownOptions() {
    var container = $('tmRoleOptions');
    var currentVal = $('tmRole') ? $('tmRole').value.trim() : '';
    var isCustom = typeof roleSelect !== 'undefined' && roleSelect.isCustom();
    if (!container) return;

    var allEntries = getAllRoleEntries();
    var groups = {};
    allEntries.forEach(function (opt) {
      if (activeRoleTab !== 'All' && opt.department !== activeRoleTab) return;
      if (!groups[opt.department]) groups[opt.department] = [];
      groups[opt.department].push(opt.title);
    });

    var listHtml = Object.keys(groups).map(function (deptName) {
      var header = activeRoleTab === 'All'
        ? '<div class="pro-select-group-label">' + esc(deptName) + '</div>'
        : '';
      var items = groups[deptName].map(function (roleName) {
        var selected = !isCustom && Boolean(currentVal) && roleName === currentVal;
        return (
          '<button type="button" class="pro-select-option' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-role-value="' + esc(roleName) + '">' +
            '<span>' + esc(roleName) + '</span>' +
            (selected ? '<span class="pro-select-check">✓</span>' : '') +
          '</button>'
        );
      }).join('');
      return header + items;
    }).join('');

    if (!listHtml) {
      listHtml = '<div class="pro-select-empty">No preset roles in this category — choose Other below.</div>';
    }

    var otherOption =
      '<div class="pro-select-other-divider"></div>' +
      '<button type="button" class="pro-select-option pro-select-option--other" role="option" data-role-other="1">' +
        '<span>Other</span>' +
        '<span class="pro-select-check">+</span>' +
      '</button>';

    container.innerHTML = listHtml + otherOption;
    container.scrollTop = 0;
  }

  function renderDeptDropdownOptions() {
    var container = $('tmDeptOptions');
    var currentVal = $('tmDepartment') ? $('tmDepartment').value.trim() : '';
    var isCustom = typeof deptSelect !== 'undefined' && deptSelect.isCustom();
    if (!container) return;

    var allDepts = getAllDepartments();
    var listHtml = allDepts.map(function (deptName) {
      var selected = !isCustom && Boolean(currentVal) && deptName === currentVal;
      return (
        '<button type="button" class="pro-select-option' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-dept-value="' + esc(deptName) + '">' +
          '<span>' + esc(deptName) + '</span>' +
          (selected ? '<span class="pro-select-check">✓</span>' : '') +
        '</button>'
      );
    }).join('');

    var otherOption =
      '<div class="pro-select-other-divider"></div>' +
      '<button type="button" class="pro-select-option pro-select-option--other" role="option" data-dept-other="1">' +
        '<span>Other</span>' +
        '<span class="pro-select-check">+</span>' +
      '</button>';

    container.innerHTML = listHtml + otherOption;
    container.scrollTop = 0;
  }

  var roleSelect = createProSelect({
    dropdownId: 'tmRoleDropdown',
    inputId: 'tmRole',
    toggleId: 'tmRoleToggle',
    menuId: 'tmRoleMenu',
    optionsId: 'tmRoleOptions',
    valueAttr: 'data-role-value',
    otherAttr: 'data-role-other',
    selectPlaceholder: 'Select role...',
    customPlaceholder: 'Type custom role...',
    onBeforeOpen: syncRoleCategoryTabs,
    renderOptions: renderRoleDropdownOptions,
    onSelectOption: function (val) {
      setSelectedTeamRole(val, !deptManualOverride && !deptSelect.isCustom());
      updateTeamPreview();
    },
    onSelectOther: function () {
      updateTeamPreview();
    },
    onInput: function () {
      updateTeamPreview();
    }
  });

  var deptSelect = createProSelect({
    dropdownId: 'tmDeptDropdown',
    inputId: 'tmDepartment',
    toggleId: 'tmDeptToggle',
    menuId: 'tmDeptMenu',
    optionsId: 'tmDeptOptions',
    valueAttr: 'data-dept-value',
    otherAttr: 'data-dept-other',
    selectPlaceholder: 'Select category...',
    customPlaceholder: 'Type custom category...',
    renderOptions: renderDeptDropdownOptions,
    onSelectOption: function (val) {
      deptManualOverride = true;
      deptSelect.setMode('select', val);
      renderDeptDropdownOptions();
      updateTeamPreview();
    },
    onSelectOther: function () {
      deptManualOverride = true;
      updateTeamPreview();
    },
    onInput: function () {
      deptManualOverride = true;
      updateTeamPreview();
    }
  });

  /* ---------- Team Contact Country Code + Leading-Zero Phone Sanitizer ---------- */
  var PHONE_COUNTRIES = [
    { iso: 'PK', name: 'Pakistan', dial: '92', placeholder: '300 1234567' },
    { iso: 'AE', name: 'United Arab Emirates', dial: '971', placeholder: '50 123 4567' },
    { iso: 'SA', name: 'Saudi Arabia', dial: '966', placeholder: '50 123 4567' },
    { iso: 'GB', name: 'United Kingdom', dial: '44', placeholder: '7911 123456' },
    { iso: 'US', name: 'United States', dial: '1', placeholder: '415 555 0199' },
    { iso: 'CA', name: 'Canada', dial: '1', placeholder: '416 555 0199' },
    { iso: 'AU', name: 'Australia', dial: '61', placeholder: '412 345 678' },
    { iso: 'DE', name: 'Germany', dial: '49', placeholder: '1512 3456789' },
    { iso: 'FR', name: 'France', dial: '33', placeholder: '6 12 34 56 78' },
    { iso: 'QA', name: 'Qatar', dial: '974', placeholder: '5512 3456' },
    { iso: 'OM', name: 'Oman', dial: '968', placeholder: '9212 3456' },
    { iso: 'KW', name: 'Kuwait', dial: '965', placeholder: '5012 3456' },
    { iso: 'BH', name: 'Bahrain', dial: '973', placeholder: '3612 3456' },
    { iso: 'TR', name: 'Turkey', dial: '90', placeholder: '532 123 4567' },
    { iso: 'MY', name: 'Malaysia', dial: '60', placeholder: '12 345 6789' },
    { iso: 'SG', name: 'Singapore', dial: '65', placeholder: '8123 4567' },
    { iso: 'IN', name: 'India', dial: '91', placeholder: '98123 45678' },
    { iso: 'BD', name: 'Bangladesh', dial: '880', placeholder: '1712 345678' },
    { iso: 'CN', name: 'China', dial: '86', placeholder: '138 0013 8000' },
    { iso: 'JP', name: 'Japan', dial: '81', placeholder: '90 1234 5678' },
    { iso: 'KR', name: 'South Korea', dial: '82', placeholder: '10 1234 5678' },
    { iso: 'NL', name: 'Netherlands', dial: '31', placeholder: '6 12345678' },
    { iso: 'IT', name: 'Italy', dial: '39', placeholder: '312 345 6789' },
    { iso: 'ES', name: 'Spain', dial: '34', placeholder: '612 34 56 78' },
    { iso: 'CH', name: 'Switzerland', dial: '41', placeholder: '78 123 45 67' },
    { iso: 'SE', name: 'Sweden', dial: '46', placeholder: '70 123 45 67' },
    { iso: 'NO', name: 'Norway', dial: '47', placeholder: '412 34 567' },
    { iso: 'DK', name: 'Denmark', dial: '45', placeholder: '20 12 34 56' },
    { iso: 'IE', name: 'Ireland', dial: '353', placeholder: '85 123 4567' },
    { iso: 'PT', name: 'Portugal', dial: '351', placeholder: '912 345 678' },
    { iso: 'PL', name: 'Poland', dial: '48', placeholder: '512 345 678' },
    { iso: 'NZ', name: 'New Zealand', dial: '64', placeholder: '21 123 4567' },
    { iso: 'ID', name: 'Indonesia', dial: '62', placeholder: '812 3456 7890' },
    { iso: 'PH', name: 'Philippines', dial: '63', placeholder: '917 123 4567' },
    { iso: 'TH', name: 'Thailand', dial: '66', placeholder: '81 234 5678' },
    { iso: 'VN', name: 'Vietnam', dial: '84', placeholder: '91 234 56 78' },
    { iso: 'EG', name: 'Egypt', dial: '20', placeholder: '100 123 4567' },
    { iso: 'JO', name: 'Jordan', dial: '962', placeholder: '7 9012 3456' },
    { iso: 'LB', name: 'Lebanon', dial: '961', placeholder: '71 123 456' },
    { iso: 'IQ', name: 'Iraq', dial: '964', placeholder: '770 123 4567' },
    { iso: 'AF', name: 'Afghanistan', dial: '93', placeholder: '70 123 4567' },
    { iso: 'IR', name: 'Iran', dial: '98', placeholder: '912 345 6789' },
    { iso: 'LK', name: 'Sri Lanka', dial: '94', placeholder: '71 234 5678' },
    { iso: 'NP', name: 'Nepal', dial: '977', placeholder: '984 1234567' },
    { iso: 'ZA', name: 'South Africa', dial: '27', placeholder: '82 123 4567' },
    { iso: 'NG', name: 'Nigeria', dial: '234', placeholder: '802 123 4567' },
    { iso: 'BR', name: 'Brazil', dial: '55', placeholder: '11 91234 5678' },
    { iso: 'MX', name: 'Mexico', dial: '52', placeholder: '55 1234 5678' }
  ];

  var SORTED_DIAL_COUNTRIES = PHONE_COUNTRIES.slice().sort(function (a, b) {
    return b.dial.length - a.dial.length;
  });

  var selectedPhoneCountry = PHONE_COUNTRIES[0];

  function findCountryByIso(iso) {
    var code = String(iso || '').trim().toUpperCase();
    return PHONE_COUNTRIES.find(function (c) { return c.iso === code; }) || PHONE_COUNTRIES[0];
  }

  function findCountryByDialDigits(digits) {
    var clean = String(digits || '').replace(/\D/g, '');
    if (!clean) return null;
    for (var i = 0; i < SORTED_DIAL_COUNTRIES.length; i++) {
      if (clean.indexOf(SORTED_DIAL_COUNTRIES[i].dial) === 0) {
        return SORTED_DIAL_COUNTRIES[i];
      }
    }
    return null;
  }

  function stripLeadingZeros(raw) {
    return String(raw || '').replace(/\D/g, '').replace(/^0+/, '');
  }

  function parsePhoneInput(rawValue, activeCountry) {
    var text = String(rawValue || '').trim();
    var country = activeCountry || selectedPhoneCountry || PHONE_COUNTRIES[0];

    if (text.indexOf('+') === 0 || text.indexOf('00') === 0) {
      var afterPrefix = text.indexOf('+') === 0 ? text.slice(1) : text.slice(2);
      var intlDigits = afterPrefix.replace(/\D/g, '');
      var matched = findCountryByDialDigits(intlDigits);
      if (matched) {
        if (country && intlDigits.indexOf(country.dial) === 0 && country.dial.length === matched.dial.length) {
          matched = country;
        }
        var remainder = intlDigits.slice(matched.dial.length);
        return {
          country: matched,
          local: stripLeadingZeros(remainder)
        };
      }
      return {
        country: country,
        local: stripLeadingZeros(intlDigits)
      };
    }

    var digitsOnly = text.replace(/\D/g, '');
    if (digitsOnly.indexOf(country.dial) === 0 && digitsOnly.length > country.dial.length + 7) {
      digitsOnly = digitsOnly.slice(country.dial.length);
    }
    return {
      country: country,
      local: stripLeadingZeros(digitsOnly)
    };
  }

  function formatInternationalPhone(country, localDigits) {
    var c = country || PHONE_COUNTRIES[0];
    var n = stripLeadingZeros(localDigits);
    if (!n) return '';
    if (c.dial === '92' && n.length > 3) {
      return '+' + c.dial + ' ' + n.slice(0, 3) + ' ' + n.slice(3);
    }
    return '+' + c.dial + ' ' + n;
  }

  function setPhoneInvalid(flag) {
    if ($('tmPhoneGroup')) $('tmPhoneGroup').classList.toggle('is-invalid', Boolean(flag));
  }

  function syncTeamPhoneState() {
    var localEl = $('tmContactLocal');
    var hiddenEl = $('tmContact');
    var isoEl = $('tmCountryIso');
    var dialEl = $('tmCountryDial');
    var metaEl = $('tmPhonePreviewMeta');
    if (isoEl) isoEl.textContent = selectedPhoneCountry.iso;
    if (dialEl) dialEl.textContent = '+' + selectedPhoneCountry.dial;
    if (localEl) localEl.placeholder = selectedPhoneCountry.placeholder;

    var localDigits = localEl ? stripLeadingZeros(localEl.value) : '';
    if (localEl && localEl.value !== localDigits) {
      localEl.value = localDigits;
    }

    var formatted = formatInternationalPhone(selectedPhoneCountry, localDigits);
    if (hiddenEl) hiddenEl.value = formatted;
    if (metaEl) {
      metaEl.textContent = formatted
        ? ('Saved: ' + formatted)
        : ('Saved: +' + selectedPhoneCountry.dial + ' ' + selectedPhoneCountry.placeholder);
    }
  }

  function setSelectedPhoneCountry(country, focusLocal) {
    selectedPhoneCountry = findCountryByIso(country && country.iso ? country.iso : country);
    syncTeamPhoneState();
    renderPhoneCountryOptions();
    updateTeamPreview();
    if (focusLocal && $('tmContactLocal')) {
      $('tmContactLocal').focus();
    }
  }

  function renderPhoneCountryOptions(filterText) {
    var container = $('tmCountryOptions');
    if (!container) return;
    var q = String(filterText != null ? filterText : ($('tmCountrySearch') ? $('tmCountrySearch').value : '')).trim().toLowerCase();
    var matches = PHONE_COUNTRIES.filter(function (c) {
      if (!q) return true;
      return c.name.toLowerCase().indexOf(q) !== -1 ||
        c.iso.toLowerCase().indexOf(q) !== -1 ||
        ('+' + c.dial).indexOf(q) !== -1 ||
        c.dial.indexOf(q) !== -1;
    });

    if (!matches.length) {
      container.innerHTML = '<div class="pro-select-empty">No matching country code.</div>';
      return;
    }

    container.innerHTML = matches.map(function (c) {
      var selected = selectedPhoneCountry.iso === c.iso;
      return (
        '<button type="button" class="pro-select-option' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-country-iso="' + esc(c.iso) + '">' +
          '<span class="phone-country-option-main">' +
            '<span class="phone-iso">' + esc(c.iso) + '</span>' +
            '<span class="phone-country-option-name">' + esc(c.name) + '</span>' +
          '</span>' +
          '<span class="phone-country-option-dial">+' + esc(c.dial) + '</span>' +
          (selected ? '<span class="pro-select-check">✓</span>' : '') +
        '</button>'
      );
    }).join('');
  }

  function createCountryDropdownController() {
    var dd = $('tmCountryDropdown');
    var toggle = $('tmCountryToggle');
    var menu = $('tmCountryMenu');
    var search = $('tmCountrySearch');
    var options = $('tmCountryOptions');

    function isOpen() {
      return Boolean(dd && dd.classList.contains('is-open'));
    }
    function close(restoreFocus) {
      if (dd) dd.classList.remove('is-open');
      if (menu) menu.hidden = true;
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      if (restoreFocus && $('tmContactLocal')) $('tmContactLocal').focus();
    }
    function open() {
      if (!dd || !menu) return;
      closeOtherProSelects(dd);
      if (search) search.value = '';
      renderPhoneCountryOptions('');
      dd.classList.add('is-open');
      menu.hidden = false;
      if (toggle) toggle.setAttribute('aria-expanded', 'true');
      if (options) options.scrollTop = 0;
      window.requestAnimationFrame(function () {
        if (search) search.focus();
      });
    }

    var ctrl = {
      dd: dd,
      open: open,
      close: close,
      isOpen: isOpen,
      isCustom: function () { return false; }
    };

    if (dd) {
      proSelectInstances.push(ctrl);
    }

    if (dd && toggle && menu) {
      toggle.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (isOpen()) close(false);
        else open();
      });
      menu.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      if (search) {
        search.addEventListener('input', function () {
          renderPhoneCountryOptions(search.value);
        });
        search.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            var firstOpt = options ? options.querySelector('[data-country-iso]') : null;
            if (firstOpt) {
              var iso = firstOpt.getAttribute('data-country-iso');
              close(false);
              setSelectedPhoneCountry(iso, true);
            }
          }
        });
      }
      if (options) {
        options.addEventListener('click', function (e) {
          var opt = e.target.closest('[data-country-iso]');
          if (!opt) return;
          e.stopPropagation();
          var iso = opt.getAttribute('data-country-iso');
          close(false);
          setSelectedPhoneCountry(iso, true);
        });
      }
      document.addEventListener('click', function (e) {
        if (isOpen() && !dd.contains(e.target)) close(false);
      });
    }

    return ctrl;
  }

  var phoneCountrySelect = createCountryDropdownController();

  function setTeamPhoneFromStored(contactValue) {
    setPhoneInvalid(false);
    var raw = String(contactValue || '').trim();
    if (!raw) {
      selectedPhoneCountry = PHONE_COUNTRIES[0];
      if ($('tmContactLocal')) $('tmContactLocal').value = '';
      syncTeamPhoneState();
      renderPhoneCountryOptions('');
      return;
    }

    var parsed = parsePhoneInput(raw, PHONE_COUNTRIES[0]);
    selectedPhoneCountry = parsed.country || PHONE_COUNTRIES[0];
    if ($('tmContactLocal')) $('tmContactLocal').value = parsed.local;
    syncTeamPhoneState();
    renderPhoneCountryOptions('');
  }

  function closeRoleDropdown() {
    roleSelect.close(false);
  }

  function closeDeptDropdown() {
    deptSelect.close(false);
  }

  function setSelectedTeamRole(roleValue, syncDepartment) {
    var nextRole = String(roleValue || '').trim();
    roleSelect.setMode('select', nextRole);
    if (syncDepartment && nextRole) {
      var match = getAllRoleEntries().find(function (opt) { return opt.title === nextRole; });
      if (match && match.department) {
        deptSelect.setMode('select', match.department);
        renderDeptDropdownOptions();
      }
    }
    renderRoleDropdownOptions();
  }

  if ($('tmRoleTabs')) {
    $('tmRoleTabs').addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-role-tab]');
      if (!tabBtn) return;
      e.stopPropagation();
      activeRoleTab = tabBtn.getAttribute('data-role-tab') || 'All';
      syncRoleCategoryTabs();
      renderRoleDropdownOptions();
    });
  }

  function updateTeamBioCounter() {
    var counter = $('tmBioCount');
    var input = $('tmBio');
    if (!counter || !input) return;
    var len = input.value.length;
    counter.textContent = len + ' / ' + MAX_TM_BIO;
    counter.classList.remove('is-warn', 'is-ok');
    if (len > 0) counter.classList.add('is-ok');
  }

  function setTeamUploadState(stateName, statusText, badgeText) {
    var zone = $('tmUploadZone');
    var statusEl = $('tmUploadStatus');
    var badgeEl = $('tmDimBadge');
    if (zone) {
      zone.classList.remove('is-valid', 'is-invalid');
      if (stateName === 'valid') zone.classList.add('is-valid');
      if (stateName === 'invalid') zone.classList.add('is-invalid');
    }
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (badgeEl && badgeText) badgeEl.textContent = badgeText;
  }

  function renderTeamCardMarkup(member, includeActions) {
    var imgSrc = resolvePreviewImg(member.image_url);
    var initials = getTeamInitials(member.full_name || 'Member');
    var bio = member.bio ? member.bio : 'Specialized contributor at Innovexa Technologies.';
    var portfolioUrl = '';
    try {
      var parsedPortfolioUrl = new URL(String(member.portfolio_url || '').trim());
      if (parsedPortfolioUrl.protocol === 'https:' || parsedPortfolioUrl.protocol === 'http:') {
        portfolioUrl = parsedPortfolioUrl.href;
      }
    } catch (_) {}

    return (
      '<article class="admin-team-card"' + (includeActions ? '' : ' style="pointer-events:none;"') + '>' +
        '<div class="admin-team-badges">' +
          '<span class="badge badge-info">' + esc(member.department || 'Web & App') + '</span>' +
          (includeActions
            ? '<span class="badge ' + (member.is_published ? 'badge-success' : 'badge-pending') + '">' + (member.is_published ? 'Published' : 'Hidden') + '</span>'
            : '<span class="badge badge-neutral">Card Preview</span>') +
        '</div>' +
        '<div class="admin-team-head">' +
          '<div class="admin-team-avatar"><div class="admin-team-avatar-inner">' +
            (imgSrc ? '<img src="' + esc(imgSrc) + '" alt="' + esc(member.full_name) + '">' : esc(initials)) +
          '</div></div>' +
          '<div class="admin-team-meta">' +
            '<h4 class="admin-team-name">' + esc(member.full_name || 'Member Name') + '</h4>' +
            '<p class="admin-team-role">' + esc(member.role_title || 'Web & App Development Lead') + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="admin-team-bio">' + esc(bio) + '</p>' +
        '<div class="admin-team-contact">' +
          '<div class="admin-team-contact-row">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>' +
            '<span>' + esc(member.email || 'member@innovexa.com') + '</span>' +
          '</div>' +
          '<div class="admin-team-contact-row">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>' +
            '<span>' + esc(member.contact_number || '+92 300 0000000') + '</span>' +
          '</div>' +
        '</div>' +
        (portfolioUrl
          ? '<a class="btn btn-secondary btn-sm" href="' + esc(portfolioUrl) + '" target="_blank" rel="noopener noreferrer">View Portfolio ↗</a>'
          : '') +
        (includeActions
          ? '<div class="admin-team-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-toggle-tm="' + esc(member.id) + '">' + (member.is_published ? 'Hide' : 'Publish') + '</button>' +
              '<div style="display:flex;gap:6px;">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-edit-tm="' + esc(member.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-danger btn-sm" data-del-tm="' + esc(member.id) + '">Delete</button>' +
              '</div>' +
            '</div>'
          : '') +
      '</article>'
    );
  }

  function updateTeamPreview() {
    var previewEl = $('tmLivePreview');
    var nameVal = $('tmName').value.trim();
    var imgRaw = $('tmImageUrl').value.trim();
    var resolvedImg = resolvePreviewImg(imgRaw);
    var initials = getTeamInitials(nameVal || 'Danish Ali');

    var dpEl = $('tmUploadAvatarPreview');
    if (dpEl) {
      dpEl.innerHTML = resolvedImg
        ? '<img src="' + esc(resolvedImg) + '" alt="Member DP preview">'
        : '<span>' + esc(initials) + '</span>';
    }
    if ($('tmClearPhotoBtn')) {
      $('tmClearPhotoBtn').hidden = !Boolean(imgRaw);
    }

    if (!previewEl) return;
    var emailVal = $('tmEmail').value.trim() || buildProfessionalEmailFromName(nameVal || 'Danish Ali');
    var roleVal = $('tmRole').value.trim();
    var deptVal = $('tmDepartment').value.trim();
    var rolePreview = roleVal || (roleSelect.isCustom() ? 'Custom Role' : 'Role / Specialization');
    var deptPreview = deptVal || (deptSelect.isCustom() ? 'Custom Category' : 'Practice Category');
    previewEl.innerHTML = renderTeamCardMarkup({
      full_name: nameVal || 'Danish Ali',
      role_title: rolePreview,
      department: deptPreview,
      email: emailVal,
      contact_number: $('tmContact').value.trim() || '+92 300 1234567',
      image_url: imgRaw,
      portfolio_url: $('tmPortfolioUrl').value.trim(),
      bio: $('tmBio').value.trim()
    }, false);
  }

  function renderTeamAdminGrid() {
    syncTeamToolbarDepartmentFilter();
    var grid = $('teamAdminGrid');
    if (!grid) return;

    if (state.teamSchemaMissing) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
          '<h4>Team table setup required in Supabase</h4>' +
          '<p>Run the updated <code>admin/schema.sql</code> in your Supabase SQL Editor to create <code>public.team_members</code>, then click Refresh.</p>' +
        '</div>';
      return;
    }

    var q = state.filters.teamSearch.toLowerCase();
    var dept = state.filters.teamDepartment;
    var status = state.filters.teamStatus;

    var items = state.team.filter(function (m) {
      if (status === 'published' && !m.is_published) return false;
      if (status === 'draft' && m.is_published) return false;
      if (dept !== 'all' && m.department !== dept) return false;
      if (!q) return true;
      return [m.full_name, m.role_title, m.department, m.email, m.contact_number, m.bio].join(' ').toLowerCase().indexOf(q) !== -1;
    });

    if (!items.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
          '<h4>No team members added yet</h4>' +
          '<p>Add team members with photo, name, role, email, and contact number to publish them on the Our Team page.</p>' +
          '<button type="button" id="emptyAddTmBtn" class="btn btn-primary">+ Add Team Member</button>' +
        '</div>';
      var emptyBtn = $('emptyAddTmBtn');
      if (emptyBtn) emptyBtn.addEventListener('click', function () { openTeamModal(); });
      return;
    }

    grid.innerHTML = items.map(function (m) {
      return renderTeamCardMarkup(m, true);
    }).join('');

    grid.querySelectorAll('[data-toggle-tm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        withButtonLock(btn, async function () {
          var member = state.team.find(function (x) { return x.id === btn.dataset.toggleTm; });
          if (!member) return;
          var res = await state.client
            .from('team_members')
            .update({ is_published: !member.is_published })
            .eq('id', member.id);
          if (res.error) { showToast(res.error.message, 'error'); return; }
          showToast(member.is_published ? 'Member hidden from Our Team page' : 'Member published on Our Team page', 'success');
          await loadAllData();
        });
      });
    });

    grid.querySelectorAll('[data-edit-tm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var member = state.team.find(function (x) { return x.id === btn.dataset.editTm; });
        if (member) openTeamModal(member);
      });
    });

    grid.querySelectorAll('[data-del-tm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var member = state.team.find(function (x) { return x.id === btn.dataset.delTm; });
        if (!member) return;
        openConfirm(
          'Delete Team Member',
          'Permanently remove "' + member.full_name + '" from Our Team?',
          'Delete Member',
          async function () {
            var res = await state.client.from('team_members').delete().eq('id', member.id);
            if (res.error) { showToast(res.error.message, 'error'); return; }
            await resequenceRemainingTeam(member.id);
            showToast('Team member deleted', 'success');
            await loadAllData();
          }
        );
      });
    });
  }

  async function resequenceRemainingTeam(deletedId) {
    var remaining = state.team.filter(function (x) { return x.id !== deletedId; });
    await Promise.all(remaining.map(function (item, idx) {
      var nextOrder = idx + 1;
      if (Number(item.sort_order) === nextOrder) return Promise.resolve();
      return state.client.from('team_members').update({ sort_order: nextOrder }).eq('id', item.id);
    }));
  }

  function cropSquareAvatarFile(file, targetSize) {
    return new Promise(function (resolve, reject) {
      if (ALLOWED_PF_TYPES.indexOf(file.type) === -1) {
        reject(new Error('Only PNG, JPG, or WebP photos are allowed.'));
        return;
      }
      if (file.size > MAX_PF_FILE_BYTES) {
        reject(new Error('Photo size must be 5 MB or less.'));
        return;
      }
      var objectUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var size = targetSize || 512;
          var side = Math.min(img.naturalWidth, img.naturalHeight);
          var sx = Math.max(0, (img.naturalWidth - side) / 2);
          var sy = Math.max(0, (img.naturalHeight - side) * 0.14);
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          canvas.toBlob(function (blob) {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Could not process uploaded photo.'));
              return;
            }
            var outFile = new File([blob], 'team-member.webp', { type: 'image/webp' });
            resolve(outFile);
          }, 'image/webp', 0.92);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not read the selected image file.'));
      };
      img.src = objectUrl;
    });
  }

  function openTeamModal(member) {
    $('teamModalTitle').textContent = member ? 'Edit Team Member' : 'Add Team Member';
    $('tmId').value = member ? member.id : '';
    $('tmName').value = member ? member.full_name : '';

    activeRoleTab = 'All';
    syncRoleCategoryTabs();
    if (member) {
      var initialRole = String(member.role_title || '').trim();
      var initialDept = String(member.department || '').trim();
      var isPresetRole = Boolean(initialRole) && Object.prototype.hasOwnProperty.call(TEAM_ROLE_DEPT_MAP, initialRole);
      var isPresetDept = Boolean(initialDept) && BASE_DEPARTMENTS.indexOf(initialDept) !== -1;

      if (!initialRole || isPresetRole) {
        roleSelect.setMode('select', initialRole);
      } else {
        roleSelect.setMode('other', initialRole, { focus: false });
      }

      if (!initialDept || isPresetDept) {
        deptSelect.setMode('select', initialDept);
      } else {
        deptSelect.setMode('other', initialDept, { focus: false });
      }

      var expectedDept = isPresetRole ? TEAM_ROLE_DEPT_MAP[initialRole] : '';
      deptManualOverride = Boolean(initialDept) && (!expectedDept || initialDept !== expectedDept || !isPresetDept);
    } else {
      roleSelect.setMode('select', '');
      deptSelect.setMode('select', '');
      deptManualOverride = false;
    }
    closeRoleDropdown();
    closeDeptDropdown();

    setTeamPhoneFromStored(member ? member.contact_number : '');
    $('tmEmail').value = member ? (member.email || '') : '';
    $('tmBio').value = member ? (member.bio || '') : '';
    $('tmImageUrl').value = member ? (member.image_url || '') : '';
    $('tmPortfolioUrl').value = member ? (member.portfolio_url || '') : '';
    $('tmPublished').checked = member ? Boolean(member.is_published) : true;
    $('tmFileInput').value = '';
    updateTeamBioCounter();
    if (member && member.image_url) {
      setTeamUploadState('valid', 'Member photo loaded.', '✓ Ready · 1:1 Portrait DP');
    } else {
      setTeamUploadState('neutral', 'Drag & drop or choose a portrait (optional). Framed automatically for clean DP display.', 'Optional · PNG / JPG / WebP · Max 5 MB');
    }
    updateTeamPreview();
    openModal('teamModal');
  }

  if ($('tmContactLocal')) {
    $('tmContactLocal').addEventListener('input', function () {
      var el = $('tmContactLocal');
      var selPos = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
      var beforeLen = el.value.length;
      var parsed = parsePhoneInput(el.value, selectedPhoneCountry);
      var countryChanged = parsed.country.iso !== selectedPhoneCountry.iso;
      selectedPhoneCountry = parsed.country;
      el.value = parsed.local;
      var delta = beforeLen - el.value.length;
      var nextPos = Math.max(0, selPos - Math.max(0, delta));
      if (typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(nextPos, nextPos); } catch (_) {}
      }
      setPhoneInvalid(false);
      syncTeamPhoneState();
      if (countryChanged) renderPhoneCountryOptions('');
      updateTeamPreview();
    });
  }

  ['tmName', 'tmEmail', 'tmContact', 'tmBio', 'tmImageUrl', 'tmPortfolioUrl'].forEach(function (id) {
    if ($(id)) $(id).addEventListener('input', updateTeamPreview);
  });
  if ($('tmBio')) $('tmBio').addEventListener('input', updateTeamBioCounter);

  if ($('addTeamMemberBtn')) $('addTeamMemberBtn').addEventListener('click', function () { openTeamModal(); });
  if ($('tmPickFileBtn')) $('tmPickFileBtn').addEventListener('click', function () { $('tmFileInput').click(); });
  if ($('tmClearPhotoBtn')) {
    $('tmClearPhotoBtn').addEventListener('click', function () {
      $('tmImageUrl').value = '';
      $('tmFileInput').value = '';
      setTeamUploadState('neutral', 'Drag & drop or choose a portrait (optional). Framed automatically for clean DP display.', 'Optional · PNG / JPG / WebP · Max 5 MB');
      updateTeamPreview();
    });
  }

  async function handleTeamPhotoFile(file) {
    if (!file) return;
    setTeamUploadState('neutral', 'Formatting ' + file.name + ' to 512×512 DP...', 'Framing & Uploading...');
    try {
      var normalizedFile = await cropSquareAvatarFile(file, 512);
      var url = await uploadMediaFile(normalizedFile, 'team');
      $('tmImageUrl').value = url;
      setTeamUploadState('valid', 'Photo framed (512×512 px) & uploaded!', '✓ Ready · 512 × 512 DP');
      updateTeamPreview();
      showToast('Member photo uploaded!', 'success');
    } catch (err) {
      $('tmFileInput').value = '';
      setTeamUploadState('invalid', err.message || 'Upload failed.', 'Upload Rejected');
      showToast(err.message || 'Could not upload photo.', 'error');
    }
  }

  if ($('tmFileInput')) {
    $('tmFileInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) handleTeamPhotoFile(e.target.files[0]);
    });
  }

  var tmZone = $('tmUploadZone');
  if (tmZone) {
    tmZone.addEventListener('dragover', function (e) { e.preventDefault(); tmZone.classList.add('is-dragover'); });
    tmZone.addEventListener('dragleave', function () { tmZone.classList.remove('is-dragover'); });
    tmZone.addEventListener('drop', function (e) {
      e.preventDefault();
      tmZone.classList.remove('is-dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleTeamPhotoFile(e.dataTransfer.files[0]);
    });
  }

  if ($('teamSearch')) {
    $('teamSearch').addEventListener('input', function (e) {
      state.filters.teamSearch = e.target.value;
      renderTeamAdminGrid();
    });
  }

  if ($('teamDepartmentFilter')) {
    $('teamDepartmentFilter').addEventListener('change', function (e) {
      state.filters.teamDepartment = e.target.value;
      renderTeamAdminGrid();
    });
  }

  if ($('teamStatusPills')) {
    $('teamStatusPills').querySelectorAll('.pill-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('teamStatusPills').querySelectorAll('.pill-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.filters.teamStatus = btn.dataset.filter;
        renderTeamAdminGrid();
      });
    });
  }

  if ($('teamForm')) {
    $('teamForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (state.teamSchemaMissing) {
        showToast('Please run admin/schema.sql in Supabase SQL Editor first.', 'error');
        return;
      }

      var id = $('tmId').value.trim();
      var fullName = $('tmName').value.trim();
      var roleTitle = $('tmRole').value.trim();
      var department = $('tmDepartment').value.trim();
      var rawEmail = $('tmEmail').value.trim();
      var email = rawEmail || buildProfessionalEmailFromName(fullName);
      var rawLocalPhone = $('tmContactLocal') ? $('tmContactLocal').value : $('tmContact').value;
      var phoneParsed = parsePhoneInput(rawLocalPhone, selectedPhoneCountry);
      selectedPhoneCountry = phoneParsed.country;
      var localDigits = phoneParsed.local;
      if ($('tmContactLocal')) $('tmContactLocal').value = localDigits;
      syncTeamPhoneState();
      var contact = $('tmContact').value.trim();
      var bio = $('tmBio').value.trim();
      var rawImageUrl = $('tmImageUrl').value.trim();
      var resolvedImg = resolvePreviewImg(rawImageUrl);
      var rawPortfolioUrl = $('tmPortfolioUrl').value.trim();
      var resolvedPortfolioUrl = '';
      if (rawPortfolioUrl) {
        try {
          var portfolioUrl = new URL(rawPortfolioUrl);
          if (portfolioUrl.protocol === 'https:' || portfolioUrl.protocol === 'http:') resolvedPortfolioUrl = portfolioUrl.href;
        } catch (_) {}
      }

      if (fullName.length < 2 || fullName.length > MAX_TM_NAME) {
        showToast('Name must be between 2 and ' + MAX_TM_NAME + ' characters.', 'error');
        return;
      }
      if (!roleTitle || roleTitle.length > 55) {
        roleSelect.setInvalid(true);
        if (!roleSelect.isCustom()) roleSelect.open();
        roleSelect.focus();
        showToast('Please select or write a valid role (max 55 chars).', 'error');
        return;
      }
      if (!department || department.length > 36) {
        deptSelect.setInvalid(true);
        if (!deptSelect.isCustom()) deptSelect.open();
        deptSelect.focus();
        showToast('Please select or write a practice category (max 36 chars).', 'error');
        return;
      }
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
        showToast('Please enter a valid email address or leave it blank.', 'error');
        return;
      }
      if (localDigits.length < 6 || localDigits.length > 15 || !contact) {
        setPhoneInvalid(true);
        if ($('tmContactLocal')) $('tmContactLocal').focus();
        showToast('Please enter a valid contact number (6-15 digits after country code).', 'error');
        return;
      }
      if (bio.length > MAX_TM_BIO) {
        showToast('Bio must be ' + MAX_TM_BIO + ' characters or less.', 'error');
        return;
      }
      if (rawImageUrl && !resolvedImg) {
        setTeamUploadState('invalid', 'Please enter a valid photo URL or leave it blank.', 'Invalid URL');
        showToast('Please enter a valid photo URL or leave it blank.', 'error');
        return;
      }
      if (rawPortfolioUrl && !resolvedPortfolioUrl) {
        showToast('Please enter a valid Portfolio URL starting with https:// or http://.', 'error');
        $('tmPortfolioUrl').focus();
        return;
      }

      var existingMember = id ? state.team.find(function (x) { return x.id === id; }) : null;
      var maxSortOrder = state.team.reduce(function (max, item) {
        var val = Number(item.sort_order) || 0;
        return val > max ? val : max;
      }, 0);

      var payload = {
        full_name: fullName,
        role_title: roleTitle,
        department: department,
        email: email,
        contact_number: contact,
        bio: bio,
        image_url: rawImageUrl || null,
        portfolio_url: resolvedPortfolioUrl || null,
        sort_order: existingMember ? (existingMember.sort_order || 0) : (maxSortOrder + 1),
        is_published: $('tmPublished').checked
      };

      var btn = $('tmSaveBtn');
      btn.disabled = true;
      btn.textContent = 'Saving...';

      try {
        var res = id
          ? await state.client.from('team_members').update(payload).eq('id', id)
          : await state.client.from('team_members').insert([payload]);
        if (res.error) throw res.error;
        closeModal('teamModal');
        showToast(id ? 'Team member updated!' : 'Team member added to Our Team page!', 'success');
        await loadAllData();
      } catch (err) {
        showToast(err.message || 'Could not save team member.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Save Team Member';
      }
    });
  }

  /* ---------- Start ---------- */
  bootstrapAuth();
})();
