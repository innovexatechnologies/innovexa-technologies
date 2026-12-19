/* ==========================================================================
   INNOVEXA TECHNOLOGIES — OUR TEAM PAGE CONTROLLER
   Instant Oval Carousel + Live Supabase Team Members Directory
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.InnovexaDB;

  function escapeHtml(value) {
    if (DB && typeof DB.escapeHtml === 'function') return DB.escapeHtml(value);
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeImageUrl(url) {
    if (DB && typeof DB.sanitizeUrl === 'function') return DB.sanitizeUrl(url, true);
    var trimmed = String(url || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed) || /^assets\//i.test(trimmed)) return trimmed;
    return '';
  }

  function getInitials(name) {
    var parts = String(name || 'IT').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return ((parts[0].charAt(0) || '') + (parts[parts.length - 1].charAt(0) || '')).toUpperCase();
  }

  /* ========================================================================
     1. INSTANT OVAL NETWORKING CAROUSEL
     ======================================================================== */
  function initOvalCarousel() {
    var shell = document.getElementById('ovalCarousel');
    var stage = document.getElementById('ovalStage');
    var track = document.getElementById('ovalTrack');
    var captionCard = document.getElementById('ovalCaptionCard');
    var captionBadge = document.getElementById('ovalCaptionBadge');
    var captionTitle = document.getElementById('ovalCaptionTitle');
    var captionSub = document.getElementById('ovalCaptionSub');

    if (!shell || !track) return;

    var slides = Array.prototype.slice.call(track.querySelectorAll('.oval-slide'));
    var total = slides.length;
    if (total === 0) return;

    var activeIndex = 0;
    var autoTimer = null;
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var touchStartX = 0;
    var touchDeltaX = 0;

    // Decode all preloaded local WebP images early so frame transitions are 0ms.
    slides.forEach(function (slide) {
      var img = slide.querySelector('img');
      if (img && typeof img.decode === 'function') {
        img.decode().catch(function () {});
      }
    });

    function relativeOffset(index, current, len) {
      var diff = (index - current + len) % len;
      if (diff > len / 2) diff -= len;
      return diff;
    }

    function updateCaption() {
      var activeSlide = slides[activeIndex];
      if (!activeSlide || !captionCard) return;

      var badge = activeSlide.getAttribute('data-badge') || '';
      var title = activeSlide.getAttribute('data-title') || '';
      var sub = activeSlide.getAttribute('data-sub') || '';

      captionCard.classList.add('is-switching');
      if (captionBadge) captionBadge.textContent = badge;
      if (captionTitle) captionTitle.textContent = title;
      if (captionSub) captionSub.textContent = sub;

      window.requestAnimationFrame(function () {
        window.setTimeout(function () {
          captionCard.classList.remove('is-switching');
        }, 120);
      });
    }

    function applyPositions() {
      slides.forEach(function (slide, idx) {
        var offset = relativeOffset(idx, activeIndex, total);
        slide.classList.remove('is-active', 'is-prev', 'is-next', 'is-far-prev', 'is-far-next');
        if (offset === 0) {
          slide.classList.add('is-active');
          slide.setAttribute('aria-hidden', 'false');
        } else if (offset === -1) {
          slide.classList.add('is-prev');
          slide.setAttribute('aria-hidden', 'true');
        } else if (offset === 1) {
          slide.classList.add('is-next');
          slide.setAttribute('aria-hidden', 'true');
        } else if (offset < -1) {
          slide.classList.add('is-far-prev');
          slide.setAttribute('aria-hidden', 'true');
        } else {
          slide.classList.add('is-far-next');
          slide.setAttribute('aria-hidden', 'true');
        }
      });

      updateCaption();
    }

    function goTo(index) {
      activeIndex = ((index % total) + total) % total;
      applyPositions();
    }

    function stopAuto() {
      if (autoTimer) {
        window.clearInterval(autoTimer);
        autoTimer = null;
      }
    }

    function startAuto() {
      if (reducedMotion || total < 2) return;
      stopAuto();
      autoTimer = window.setInterval(function () {
        goTo(activeIndex + 1);
      }, 4200);
    }

    slides.forEach(function (slide, idx) {
      slide.addEventListener('click', function () {
        if (idx !== activeIndex) {
          goTo(idx);
          startAuto();
        }
      });
    });

    shell.addEventListener('mouseenter', stopAuto);
    shell.addEventListener('mouseleave', startAuto);
    shell.addEventListener('focusin', stopAuto);
    shell.addEventListener('focusout', startAuto);

    shell.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(activeIndex - 1);
        startAuto();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(activeIndex + 1);
        startAuto();
      }
    });

    if (stage) {
      stage.addEventListener('touchstart', function (e) {
        if (e.touches && e.touches[0]) {
          touchStartX = e.touches[0].clientX;
          touchDeltaX = 0;
        }
      }, { passive: true });

      stage.addEventListener('touchmove', function (e) {
        if (e.touches && e.touches[0]) {
          touchDeltaX = e.touches[0].clientX - touchStartX;
        }
      }, { passive: true });

      stage.addEventListener('touchend', function () {
        if (Math.abs(touchDeltaX) > 42) {
          if (touchDeltaX < 0) goTo(activeIndex + 1);
          else goTo(activeIndex - 1);
          startAuto();
        }
        touchStartX = 0;
        touchDeltaX = 0;
      });
    }

    applyPositions();
    startAuto();
  }

  /* ========================================================================
     2. DYNAMIC TEAM DIRECTORY (SUPABASE)
     ======================================================================== */
  var teamState = {
    members: [],
    activeFilter: 'All',
    loaded: false
  };

  function normalizePhoneHref(contact) {
    var cleaned = String(contact || '').replace(/[^\d+]/g, '');
    return cleaned ? 'tel:' + cleaned : '';
  }

  function renderTeamGrid() {
    var grid = document.getElementById('teamGrid');
    var metric = document.getElementById('teamCountMetric');
    if (metric) {
      metric.textContent = teamState.members.length ? (teamState.members.length + '+') : '—';
    }
    if (!grid) return;

    if (!teamState.loaded) {
      grid.innerHTML = '<div class="team-empty">Loading team directory...</div>';
      return;
    }

    var filtered = teamState.activeFilter === 'All'
      ? teamState.members
      : teamState.members.filter(function (member) {
          return member.department === teamState.activeFilter;
        });

    if (filtered.length === 0) {
      grid.innerHTML = teamState.members.length === 0
        ? '<div class="team-empty">Team profiles are managed directly from the Innovexa Admin Studio and will appear here once published.</div>'
        : '<div class="team-empty">No team members found in the ' + escapeHtml(teamState.activeFilter) + ' practice yet.</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (member) {
      var name = member.full_name || 'Team Member';
      var role = member.role_title || 'Specialist';
      var dept = member.department || 'Web & App';
      var email = member.email || '';
      var contact = member.contact_number || '';
      var bio = member.bio || 'Dedicated specialist building scalable digital products and measurable client growth at Innovexa.';
      var portfolioUrl = window.InnovexaDB && typeof window.InnovexaDB.sanitizeUrl === 'function'
        ? window.InnovexaDB.sanitizeUrl(member.portfolio_url, false)
        : '';

      var safeAvatar = sanitizeImageUrl(member.image_url);
      var avatarHtml = safeAvatar
        ? '<img src="' + escapeHtml(safeAvatar) + '" alt="' + escapeHtml(name) + '" loading="lazy">'
        : '<span>' + escapeHtml(getInitials(name)) + '</span>';

      var telHref = normalizePhoneHref(contact);

      return (
        '<article class="member-card">' +
          '<div class="member-top">' +
            '<div class="member-avatar-wrap"><div class="member-avatar-inner">' + avatarHtml + '</div></div>' +
            '<div class="member-meta">' +
              '<span class="member-dept">' + escapeHtml(dept) + '</span>' +
              '<h3 class="member-name" title="' + escapeHtml(name) + '">' + escapeHtml(name) + '</h3>' +
              '<p class="member-role" title="' + escapeHtml(role) + '">' + escapeHtml(role) + '</p>' +
            '</div>' +
          '</div>' +
          '<p class="member-bio">' + escapeHtml(bio) + '</p>' +
          '<div class="member-contact-box">' +
            (email
              ? '<a class="member-contact-row" href="mailto:' + escapeHtml(email) + '" title="' + escapeHtml(email) + '">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>' +
                  '<span>' + escapeHtml(email) + '</span>' +
                '</a>'
              : '') +
            (contact
              ? (telHref
                  ? '<a class="member-contact-row" href="' + escapeHtml(telHref) + '" title="' + escapeHtml(contact) + '">' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>' +
                      '<span>' + escapeHtml(contact) + '</span>' +
                    '</a>'
                  : '<div class="member-contact-row">' +
                      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>' +
                      '<span>' + escapeHtml(contact) + '</span>' +
                    '</div>')
              : '') +
          '</div>' +
          (portfolioUrl
            ? '<a class="member-portfolio-link" href="' + escapeHtml(portfolioUrl) + '" target="_blank" rel="noopener noreferrer">View Portfolio <span aria-hidden="true">↗</span></a>'
            : '') +
        '</article>'
      );
    }).join('');
  }

  var BASE_PRACTICES = ['Web & App', 'E-Commerce', 'Digital Marketing', 'AI, Cloud & Design', 'Leadership'];

  function syncPublicFilterTabs() {
    var filters = document.getElementById('teamFilters');
    if (!filters) return;

    var seen = {};
    var tabs = ['All'];
    BASE_PRACTICES.forEach(function (p) {
      seen[p] = true;
      tabs.push(p);
    });
    teamState.members.forEach(function (m) {
      var dept = String(m.department || '').trim();
      if (dept && !seen[dept]) {
        seen[dept] = true;
        tabs.push(dept);
      }
    });

    if (tabs.indexOf(teamState.activeFilter) === -1) {
      teamState.activeFilter = 'All';
    }

    filters.innerHTML = tabs.map(function (tabName) {
      var active = tabName === teamState.activeFilter;
      return '<button type="button" class="team-filter-btn' + (active ? ' is-active' : '') + '" data-filter="' + escapeHtml(tabName) + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' + escapeHtml(tabName) + '</button>';
    }).join('');
  }

  function initTeamFilters() {
    var filters = document.getElementById('teamFilters');
    if (!filters) return;

    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('.team-filter-btn');
      if (!btn) return;
      var filter = btn.getAttribute('data-filter') || 'All';
      teamState.activeFilter = filter;

      filters.querySelectorAll('.team-filter-btn').forEach(function (item) {
        var active = item === btn;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      renderTeamGrid();
    });
  }

  async function loadTeamMembers() {
    if (!DB || !DB.isConfigured()) {
      teamState.members = [];
      teamState.loaded = true;
      syncPublicFilterTabs();
      renderTeamGrid();
      return;
    }

    try {
      var rows = await DB.fetchPublishedTeamMembers();
      teamState.members = Array.isArray(rows) ? rows : [];
    } catch (err) {
      console.warn('Unable to load team members from Supabase:', err && err.message ? err.message : err);
      teamState.members = [];
    } finally {
      teamState.loaded = true;
      syncPublicFilterTabs();
      renderTeamGrid();
    }
  }

  window.InnovexaTeam = {
    getMembers: function () {
      return teamState.members.slice();
    },
    reload: loadTeamMembers
  };

  document.addEventListener('DOMContentLoaded', function () {
    initOvalCarousel();
    initTeamFilters();
    renderTeamGrid();
    loadTeamMembers();
  });
})();
