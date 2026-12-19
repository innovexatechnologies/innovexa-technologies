/* ==========================================================================
   INNOVEXA TECHNOLOGIES — SHARED SUPABASE CLIENT & HELPERS
   ========================================================================== */
(function (global) {
  'use strict';

  var SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  var LOCAL_OVERRIDE_KEY = 'innovexa_supabase_override_v1';
  var clientPromise = null;
  var cachedClient = null;

  function readLocalOverride() {
    try {
      var raw = global.localStorage.getItem(LOCAL_OVERRIDE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.url === 'string' && typeof parsed.anonKey === 'string') {
        return parsed;
      }
    } catch (e) {
      /* ignore storage errors */
    }
    return null;
  }

  function getConfig() {
    var base = global.INNOVEXA_SUPABASE_CONFIG || {};
    var url = (base.url || '').trim();
    var anonKey = (base.anonKey || '').trim();
    var mediaBucket = (base.mediaBucket || 'innovexa-media').trim() || 'innovexa-media';

    if ((!url || !anonKey)) {
      var override = readLocalOverride();
      if (override) {
        url = (override.url || '').trim();
        anonKey = (override.anonKey || '').trim();
        if (override.mediaBucket) mediaBucket = override.mediaBucket.trim();
      }
    }

    return {
      url: url.replace(/\/+$/, ''),
      anonKey: anonKey,
      mediaBucket: mediaBucket
    };
  }

  function isConfigured() {
    var cfg = getConfig();
    return Boolean(
      cfg.url &&
      cfg.anonKey &&
      /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url)
    ) || Boolean(cfg.url && cfg.anonKey && /^https?:\/\//i.test(cfg.url));
  }

  function saveLocalOverride(url, anonKey, mediaBucket) {
    try {
      global.localStorage.setItem(
        LOCAL_OVERRIDE_KEY,
        JSON.stringify({
          url: String(url || '').trim().replace(/\/+$/, ''),
          anonKey: String(anonKey || '').trim(),
          mediaBucket: String(mediaBucket || 'innovexa-media').trim() || 'innovexa-media'
        })
      );
      cachedClient = null;
      clientPromise = null;
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearLocalOverride() {
    try {
      global.localStorage.removeItem(LOCAL_OVERRIDE_KEY);
    } catch (e) {
      /* ignore */
    }
    cachedClient = null;
    clientPromise = null;
  }

  function loadSdk() {
    if (global.supabase && typeof global.supabase.createClient === 'function') {
      return Promise.resolve(global.supabase);
    }
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-supabase-sdk]');
      if (existing) {
        existing.addEventListener('load', function () { resolve(global.supabase); });
        existing.addEventListener('error', function () { reject(new Error('Failed to load Supabase SDK.')); });
        return;
      }
      var script = document.createElement('script');
      script.src = SUPABASE_CDN;
      script.async = true;
      script.setAttribute('data-supabase-sdk', '1');
      script.onload = function () {
        if (global.supabase && typeof global.supabase.createClient === 'function') {
          resolve(global.supabase);
        } else {
          reject(new Error('Supabase SDK loaded but createClient is unavailable.'));
        }
      };
      script.onerror = function () {
        reject(new Error('Unable to load Supabase SDK from CDN.'));
      };
      document.head.appendChild(script);
    });
  }

  function getClient(options) {
    if (!isConfigured()) {
      return Promise.resolve(null);
    }
    var opts = options || {};
    var useMemoryAuth = opts.persistSession === false;
    var detectSessionInUrl = opts.detectSessionInUrl !== undefined
      ? Boolean(opts.detectSessionInUrl)
      : !useMemoryAuth;

    if (!useMemoryAuth && cachedClient) {
      return Promise.resolve(cachedClient);
    }
    if (!useMemoryAuth && clientPromise) {
      return clientPromise;
    }
    var cfg = getConfig();
    var promise = loadSdk()
      .then(function (sdk) {
        var client = sdk.createClient(cfg.url, cfg.anonKey, {
          auth: {
            persistSession: !useMemoryAuth,
            autoRefreshToken: true,
            detectSessionInUrl: detectSessionInUrl
          }
        });
        if (!useMemoryAuth) {
          cachedClient = client;
        }
        return client;
      })
      .catch(function (err) {
        if (!useMemoryAuth) {
          clientPromise = null;
        }
        throw err;
      });
    if (!useMemoryAuth) {
      clientPromise = promise;
    }
    return promise;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url, allowRelative) {
    var raw = String(url || '').trim();
    if (!raw) return '';
    if (allowRelative && /^(assets\/|\.\.?\/|\/)/i.test(raw) && !/^\/\//.test(raw)) {
      return raw;
    }
    try {
      var parsed = new URL(raw, global.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return raw;
      }
    } catch (e) {
      return '';
    }
    return '';
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    var date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return String(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function fetchPublishedProjects() {
    var client = await getClient();
    if (!client) return null;
    var res = await client
      .from('portfolio_projects')
      .select('id, code_label, category, status_badge, title, description, tags, project_url, image_url, art_theme, sort_order, created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: true })
      .order('sort_order', { ascending: true });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function fetchPublishedBlogs() {
    var client = await getClient();
    if (!client) return null;
    var res = await client
      .from('blog_posts')
      .select('id, title, slug, category, excerpt, content, author_name, read_time, published_date, cover_image_url, visual_theme, is_featured, is_carousel, created_at')
      .eq('is_published', true)
      .order('published_date', { ascending: false })
      .order('created_at', { ascending: false });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function fetchApprovedReviews() {
    var client = await getClient();
    if (!client) return null;
    var res = await client
      .from('reviews')
      .select('id, reviewer_name, reviewer_role, company, service_type, rating, review_text, is_featured, created_at')
      .eq('status', 'approved')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function fetchPublishedTeamMembers() {
    var client = await getClient();
    if (!client) return null;
    var res = await client
      .from('team_members')
      .select('id, full_name, role_title, department, email, contact_number, image_url, portfolio_url, bio, sort_order, created_at')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function submitPublicReview(payload) {
    var client = await getClient();
    if (!client) {
      throw new Error('Supabase is not configured yet. Please add your Supabase URL and Anon Key in js/supabase-config.js.');
    }
    var clean = {
      reviewer_name: String(payload.reviewer_name || '').trim(),
      reviewer_role: String(payload.reviewer_role || '').trim() || 'Client',
      company: String(payload.company || '').trim() || null,
      service_type: String(payload.service_type || '').trim() || 'Product & Web',
      rating: Number(payload.rating) || 5,
      review_text: String(payload.review_text || '').trim(),
      reviewer_email: String(payload.reviewer_email || '').trim() || null,
      status: 'pending',
      is_featured: false
    };
    var res = await client.from('reviews').insert([clean]);
    if (res.error) throw res.error;
    return true;
  }

  global.InnovexaDB = {
    getConfig: getConfig,
    isConfigured: isConfigured,
    saveLocalOverride: saveLocalOverride,
    clearLocalOverride: clearLocalOverride,
    getClient: getClient,
    escapeHtml: escapeHtml,
    sanitizeUrl: sanitizeUrl,
    formatDate: formatDate,
    slugify: slugify,
    fetchPublishedProjects: fetchPublishedProjects,
    fetchPublishedBlogs: fetchPublishedBlogs,
    fetchApprovedReviews: fetchApprovedReviews,
    fetchPublishedTeamMembers: fetchPublishedTeamMembers,
    submitPublicReview: submitPublicReview
  };
})(window);
