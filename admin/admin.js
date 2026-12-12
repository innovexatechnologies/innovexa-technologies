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
    filters: {
      portfolioStatus: 'all',
      portfolioSearch: '',
      blogCategory: 'all',
      blogStatus: 'all',
      blogSearch: '',
      reviewStatus: 'pending',
      reviewSearch: '',
      reviewRating: 'all',
      reviewCategory: 'all'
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

  /* ---------- Modal Helpers ---------- */
  function openModal(id) {
    var modal = $(id);
    if (modal) modal.hidden = false;
  }

  function closeModal(id) {
    var modal = $(id);
    if (modal) modal.hidden = true;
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
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach(function (m) { m.hidden = true; });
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

  /* ---------- Auth & Admin Verification ---------- */
  async function verifyAdminUser(client, user) {
    if (!user) return false;
    var res = await client
      .from('admin_users')
      .select('user_id, email, full_name')
      .eq('user_id', user.id)
      .maybeSingle();
    if (res.error) throw res.error;
    return Boolean(res.data);
  }

  async function enterApp(user) {
    state.user = user;
    authView.hidden = true;
    appView.hidden = false;
    $('adminEmailDisplay').textContent = user.email || 'Admin';
    $('adminAvatar').textContent = (user.email || 'IA').slice(0, 2).toUpperCase();
    await loadAllData();
  }

  function enterAuth() {
    state.user = null;
    appView.hidden = true;
    authView.hidden = false;
    if ($('loginPassword')) $('loginPassword').value = '';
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

  async function bootstrapAuth() {
    clearStoredAuthTokens();
    if (!DB.isConfigured()) {
      enterAuth();
      return;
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

    var btn = $('loginSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    showAuthAlert('', '');

    try {
      state.client = await DB.getClient({ persistSession: false });
      var res = await state.client.auth.signInWithPassword({ email: email, password: password });
      if (res.error) throw res.error;

      var isAdmin = await verifyAdminUser(state.client, res.data.user);
      if (!isAdmin) {
        await state.client.auth.signOut();
        throw new Error('Access denied: this user is not listed in public.admin_users.');
      }

      await enterApp(res.data.user);
      showToast('Signed in to Innovexa Admin Studio', 'success');
    } catch (err) {
      showAuthAlert(err.message || 'Sign in failed.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>Sign In to Dashboard</span>';
    }
  });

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
          .order('created_at', { ascending: false })
      ]);

      if (results[0].error) throw results[0].error;
      if (results[1].error) throw results[1].error;
      if (results[2].error) throw results[2].error;

      state.projects = results[0].data || [];
      state.blogs = results[1].data || [];
      state.reviews = results[2].data || [];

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
        '<span>Avg Rating: <strong style="color:#fbbf24;">' + esc(avg) + ' ★</strong></span>';
    }

    // Recent Summary
    var latestProject = state.projects.length ? state.projects[state.projects.length - 1] : null;
    var latestBlog = state.blogs[0];
    $('overviewRecentSummary').innerHTML =
      '<div class="summary-row"><span>Latest Product</span><strong>' + esc(latestProject ? latestProject.title : 'None yet') + '</strong></div>' +
      '<div class="summary-row"><span>Latest Blog</span><strong>' + esc(latestBlog ? latestBlog.title : 'None yet') + '</strong></div>' +
      '<div class="summary-row"><span>Reviews Live</span><strong>' + approved.length + ' approved / ' + pending.length + ' pending</strong></div>';
  }

  $('qaAddProject').addEventListener('click', function () { switchTab('portfolio'); openPortfolioModal(); });
  $('qaAddBlog').addEventListener('click', function () { switchTab('blogs'); openBlogModal(); });
  $('qaAddReview').addEventListener('click', function () { switchTab('reviews'); openReviewModal(); });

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
          '<div style="font-family:var(--font-mono);font-size:0.7rem;letter-spacing:0.16em;color:rgba(238,240,245,0.62);margin-bottom:2px;">' + esc(code) + '</div>' +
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

      return (
        '<article class="review-mod-card ' + (r.status === 'pending' ? 'is-pending' : '') + '">' +
          '<div class="review-mod-head">' +
            '<div class="reviewer-id">' +
              '<div class="reviewer-avatar">' + esc(initials) + '</div>' +
              '<div>' +
                '<strong>' + esc(r.reviewer_name) + '</strong>' +
                '<span>' + esc(r.reviewer_role || 'Client') + (r.company ? ' · ' + esc(r.company) : '') + '</span>' +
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

  function syncAdminReviewPlaceholders() {
    var isStudent = $('rvService').value === 'Student Review';
    $('rvRole').placeholder = isStudent ? 'Course / Program (e.g. Web Dev)' : 'Founder / Product Lead';
    $('rvCompany').placeholder = isStudent ? 'Batch (e.g. Batch 2026)' : 'Optional';
  }

  $('rvService').addEventListener('change', syncAdminReviewPlaceholders);

  function openReviewModal(rv) {
    $('reviewModalTitle').textContent = rv ? 'Edit / Moderate Review' : 'Add Verified Review';
    $('rvId').value = rv ? rv.id : '';
    $('rvName').value = rv ? rv.reviewer_name : '';
    $('rvRole').value = rv ? (rv.reviewer_role || '') : '';
    $('rvCompany').value = rv ? (rv.company || '') : '';
    $('rvService').value = rv ? (rv.service_type || 'Product & Web') : 'Product & Web';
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
    var reviewText = $('rvText').value.trim();
    if (reviewerName.length < 2 || reviewerName.length > MAX_RV_NAME) {
      showToast('Client name must be between 2 and ' + MAX_RV_NAME + ' characters.', 'error');
      return;
    }
    if (reviewText.length < MIN_RV_TEXT || reviewText.length > MAX_RV_TEXT) {
      showToast('Review message must be between ' + MIN_RV_TEXT + ' and ' + MAX_RV_TEXT + ' characters.', 'error');
      return;
    }
    var status = $('rvStatus').value;
    var selectedService = $('rvService').value;
    var defaultRole = selectedService === 'Student Review' ? 'Course Student' : 'Client';
    var payload = {
      reviewer_name: reviewerName,
      reviewer_role: $('rvRole').value.trim() || defaultRole,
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

  /* ---------- Start ---------- */
  bootstrapAuth();
})();
