/* ==========================================================================
   INNOVEXA TECHNOLOGIES — BLOG JOURNAL (SUPABASE + READER MODAL)
   Runs inside demo.html (and supports parent blog.html modal overlay).
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.InnovexaDB;
  if (!DB) return;

  var esc = DB.escapeHtml;
  var postsById = {};
  var activeFilter = 'all';

  function renderArticleBody(text) {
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

  function isLightModeActive() {
    if (document.documentElement.getAttribute('data-theme') === 'light') return true;
    try {
      return window.localStorage.getItem('innovexa-theme') === 'light';
    } catch (e) {
      return false;
    }
  }

  function applyLocalReaderModalTheme(modal) {
    if (!modal) return;
    var isLight = isLightModeActive();
    modal.style.background = isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(4, 6, 12, 0.84)';
    var dialog = modal.querySelector('[role="dialog"]');
    if (dialog) {
      dialog.style.background = isLight ? '#ffffff' : '#0b1124';
      dialog.style.borderColor = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(198, 206, 224, 0.22)';
      dialog.style.color = isLight ? '#1e293b' : '#e5ebf5';
      dialog.style.boxShadow = isLight ? '0 28px 72px rgba(15, 23, 42, 0.22)' : '0 28px 80px rgba(0, 0, 0, 0.75)';
    }
    var closeBtn = modal.querySelector('#localReaderClose');
    if (closeBtn) {
      closeBtn.style.borderColor = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)';
      closeBtn.style.background = isLight ? '#f1f5f9' : '#121b38';
      closeBtn.style.color = isLight ? '#0f172a' : '#ffffff';
    }
  }

  function ensureLocalReaderModal() {
    var existing = document.getElementById('innovexaArticleModal');
    if (existing) {
      applyLocalReaderModalTheme(existing);
      return existing;
    }

    var modal = document.createElement('div');
    modal.id = 'innovexaArticleModal';
    modal.hidden = true;
    modal.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:rgba(4,6,12,0.84);backdrop-filter:blur(10px);' +
      'display:flex;align-items:center;justify-content:center;padding:20px;overflow-y:auto;';
    modal.innerHTML =
      '<div role="dialog" aria-modal="true" style="width:min(100%,780px);max-height:90vh;overflow-y:auto;' +
      'background:#0b1124;border:1px solid rgba(198,206,224,0.22);border-radius:20px;padding:30px;' +
      'color:#e5ebf5;box-shadow:0 28px 80px rgba(0,0,0,0.75);position:relative;font-family:Inter,system-ui,sans-serif;">' +
        '<button type="button" id="localReaderClose" aria-label="Close article" style="position:sticky;top:0;float:right;' +
        'width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,0.16);background:#121b38;' +
        'color:#fff;font-size:16px;cursor:pointer;">✕</button>' +
        '<div id="localReaderBody"></div>' +
      '</div>';
    document.body.appendChild(modal);
    applyLocalReaderModalTheme(modal);

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.hidden = true;
    });
    modal.querySelector('#localReaderClose').addEventListener('click', function () {
      modal.hidden = true;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') modal.hidden = true;
    });
    return modal;
  }

  function buildReaderHtml(post) {
    var cover = DB.sanitizeUrl(post.cover_image_url, true);
    var isLight = isLightModeActive();
    return (
      '<div style="font-family:\'IBM Plex Mono\',monospace;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:' + (isLight ? '#1d4ed8' : '#7fa6ff') + ';margin-bottom:10px;">' +
        esc(post.category || 'Journal') +
      '</div>' +
      '<h1 style="margin:0 0 12px;font-size:clamp(1.45rem,3vw,2.1rem);line-height:1.2;color:' + (isLight ? '#0f172a' : '#f3f6fc') + ';">' + esc(post.title) + '</h1>' +
      '<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:' + (isLight ? '#64748b' : '#8e9ab8') + ';margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid ' + (isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.1)') + ';">' +
        '<span>By ' + esc(post.author_name || 'Innovexa Team') + '</span>' +
        '<span>' + esc(post.read_time || '5 min read') + '</span>' +
        '<span>' + esc(DB.formatDate(post.published_date)) + '</span>' +
      '</div>' +
      (cover
        ? '<img src="' + esc(cover) + '" alt="' + esc(post.title) + '" style="width:100%;max-height:340px;object-fit:cover;border-radius:14px;margin-bottom:22px;">'
        : '') +
      '<div class="reader-prose" style="font-size:16px;line-height:1.75;color:' + (isLight ? '#334155' : '#cfd7e6') + ';">' +
        renderArticleBody(post.content || post.excerpt) +
      '</div>'
    );
  }

  function openArticle(post) {
    if (!post) return;
    var payload = {
      type: 'innovexa-open-article',
      html: buildReaderHtml(post),
      title: post.title
    };
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(payload, '*');
        return;
      } catch (e) {
        /* fallback to local modal */
      }
    }
    var modal = ensureLocalReaderModal();
    modal.querySelector('#localReaderBody').innerHTML = payload.html;
    modal.hidden = false;
  }

  function extractStaticCardPost(card, idx) {
    var titleEl = card.querySelector('.article-title');
    var excerptEl = card.querySelector('.article-excerpt');
    var catEl = card.querySelector('.article-category');
    var metaSpans = card.querySelectorAll('.article-meta span');
    return {
      id: 'static-' + idx,
      title: titleEl ? titleEl.textContent.trim() : 'Innovexa Article',
      category: catEl ? catEl.textContent.trim() : (card.dataset.category || 'engineering'),
      excerpt: excerptEl ? excerptEl.textContent.trim() : '',
      content: (excerptEl ? excerptEl.textContent.trim() : '') + '\n\nScale should be intentional. At Innovexa Technologies, we build digital systems designed for long-term clarity, performance, and human usability.',
      author_name: 'Innovexa Team',
      read_time: metaSpans[0] ? metaSpans[0].textContent.trim() : '5 min read',
      published_date: metaSpans[1] ? metaSpans[1].textContent.trim() : ''
    };
  }

  function wireStaticReadButtons() {
    document.querySelectorAll('.article-card').forEach(function (card, idx) {
      if (!card.dataset.postId) {
        var staticPost = extractStaticCardPost(card, idx);
        postsById[staticPost.id] = staticPost;
        card.dataset.postId = staticPost.id;
      }
    });

    document.addEventListener('click', function (e) {
      var readBtn = e.target.closest('.flip-read-button');
      if (readBtn) {
        var card = readBtn.closest('.article-card');
        var id = card && card.dataset.postId;
        if (id && postsById[id]) {
          openArticle(postsById[id]);
        }
        return;
      }

      var slideLink = e.target.closest('.journal-slide-link');
      if (slideLink) {
        e.preventDefault();
        if (slideLink.dataset.postId && postsById[slideLink.dataset.postId]) {
          openArticle(postsById[slideLink.dataset.postId]);
        } else {
          var slide = slideLink.closest('.journal-slide');
          var sTitle = slide && slide.querySelector('.journal-slide-title');
          var sDesc = slide && slide.querySelector('.journal-slide-description');
          var sEyebrow = slide && slide.querySelector('.journal-slide-eyebrow');
          var sMeta = slide ? slide.querySelectorAll('.journal-slide-meta span') : [];
          openArticle({
            title: sTitle ? sTitle.textContent.trim() : 'Innovexa Journal',
            category: sEyebrow ? sEyebrow.textContent.replace(/^Latest\s*\/\s*/i, '').trim() : 'Journal',
            author_name: sMeta[0] ? sMeta[0].textContent.trim() : 'Innovexa Team',
            read_time: sMeta[1] ? sMeta[1].textContent.trim() : '6 min read',
            published_date: sMeta[2] ? sMeta[2].textContent.trim() : '',
            content: (sDesc ? sDesc.textContent.trim() : '') + '\n\nAt Innovexa Technologies, we design and engineer systems with clarity, maintainability, and real human outcomes in mind.'
          });
        }
        return;
      }

      var spotlightLink = e.target.closest('.spotlight-link');
      if (spotlightLink) {
        e.preventDefault();
        var featuredId = spotlightLink.dataset.postId;
        if (featuredId && postsById[featuredId]) {
          openArticle(postsById[featuredId]);
        } else {
          openArticle({
            title: 'The future belongs to systems that feel human.',
            category: 'Long Read',
            author_name: 'Hamza Farooq — Head of Engineering',
            read_time: '9 min read',
            published_date: 'Sep 2026',
            content:
              'Technology becomes powerful when complexity disappears from the experience.\n\n' +
              '> “The best technology doesn’t ask people to understand it. It understands what people are trying to do.”\n\n' +
              'Every product decision at Innovexa starts from human intent—reducing friction, simplifying architecture, and letting teams focus on real outcomes.'
          });
        }
      }
    });
  }

  function applyCategoryFilter(filter) {
    activeFilter = filter || 'all';
    var cards = document.querySelectorAll('.article-card');
    var noResults = document.getElementById('noResults');
    var visibleCount = 0;

    cards.forEach(function (card) {
      var show = activeFilter === 'all' || card.dataset.category === activeFilter;
      card.classList.toggle('hidden', !show);
      if (show) visibleCount += 1;
    });

    if (noResults) {
      noResults.classList.toggle('show', visibleCount === 0);
    }
  }

  function wireDynamicCategoryFilter() {
    var buttons = document.querySelectorAll('.filter-button');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        applyCategoryFilter(btn.dataset.filter);
      });
    });
  }

  function renderHeroFeatured(post) {
    var el = document.querySelector('.hero-featured');
    if (!el || !post) return;
    el.style.cursor = 'pointer';
    el.innerHTML =
      '<div class="featured-label">Featured / ' + esc(post.category) + '</div>' +
      '<h2 class="featured-title">' + esc(post.title) + '</h2>' +
      '<p class="featured-excerpt">' + esc(post.excerpt) + '</p>' +
      '<div class="featured-meta">' +
        '<span>' + esc(post.author_name || 'Innovexa Team') + '</span>' +
        '<span>' + esc(post.read_time || '5 min read') + '</span>' +
        '<span>' + esc(DB.formatDate(post.published_date)) + '</span>' +
      '</div>';
    el.onclick = function () { openArticle(post); };
  }

  function renderCarousel(posts) {
    var carousel = document.getElementById('journalCarousel');
    if (!carousel || !posts.length) return;

    var slideThemes = ['journal-image-one', 'journal-image-two', 'journal-image-three', 'journal-image-four'];
    carousel.innerHTML = posts.slice(0, 4).map(function (post, idx) {
      var cover = DB.sanitizeUrl(post.cover_image_url, true);
      var imgStyle = cover ? ' style="background-image:url(\'' + esc(cover) + '\');background-size:cover;background-position:center;"' : '';
      return (
        '<article class="journal-slide' + (idx === 0 ? ' active' : '') + '" data-slide="' + idx + '">' +
          '<div class="journal-slide-image ' + slideThemes[idx % slideThemes.length] + '"' + imgStyle + '></div>' +
          '<div class="journal-architecture"></div>' +
          '<div class="journal-slide-content">' +
            '<div class="journal-slide-copy">' +
              '<div class="journal-slide-eyebrow">Latest / ' + esc(post.category) + '</div>' +
              '<h2 class="journal-slide-title">' + esc(post.title) + '</h2>' +
              '<p class="journal-slide-description">' + esc(post.excerpt) + '</p>' +
              '<div class="journal-slide-meta">' +
                '<span>' + esc(post.author_name || 'Innovexa Team') + '</span>' +
                '<span>' + esc(post.read_time || '5 min read') + '</span>' +
                '<span>' + esc(DB.formatDate(post.published_date)) + '</span>' +
              '</div>' +
              '<a href="#article-' + esc(post.slug) + '" class="journal-slide-link" data-post-id="' + esc(post.id) + '">Read Article →</a>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    // Re-initialize rotation for the dynamically rendered slides
    var newSlides = carousel.querySelectorAll('.journal-slide');
    var idx = 0;
    if (carousel._dynamicTimer) clearInterval(carousel._dynamicTimer);
    if (newSlides.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      carousel._dynamicTimer = setInterval(function () {
        idx = (idx + 1) % newSlides.length;
        newSlides.forEach(function (s, n) { s.classList.toggle('active', n === idx); });
      }, 6000);
    }
  }

  function renderArticleCards(posts) {
    var grid = document.querySelector('.article-grid');
    if (!grid) return;

    var noResultsHtml = '<div class="no-results" id="noResults">No articles found in this category.</div>';
    if (!posts.length) {
      grid.innerHTML = '<div class="no-results show" id="noResults">No published articles yet. Add one from the Admin Panel.</div>';
      return;
    }

    var cardsHtml = posts.map(function (post) {
      var cat = (post.category || 'engineering').toLowerCase();
      var themeClass = post.visual_theme || ('image-' + cat);
      var cover = DB.sanitizeUrl(post.cover_image_url, true);
      var imgStyle = cover
        ? ' style="background-image:url(\'' + esc(cover) + '\');background-size:cover;background-position:center;"'
        : '';

      return (
        '<article class="article-card is-visible" data-category="' + esc(cat) + '" data-post-id="' + esc(post.id) + '">' +
          '<div class="article-card-inner">' +
            '<div class="article-card-face article-front">' +
              '<div class="article-image ' + esc(themeClass) + '"' + imgStyle + '></div>' +
              '<div class="article-content">' +
                '<div class="article-category" style="text-transform:capitalize;">' + esc(cat) + '</div>' +
                '<h3 class="article-title">' + esc(post.title) + '</h3>' +
                '<p class="article-excerpt">' + esc(post.excerpt) + '</p>' +
                '<div class="article-meta">' +
                  '<span>' + esc(post.read_time || '5 min read') + '</span>' +
                  '<span>' + esc(DB.formatDate(post.published_date)) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="article-card-face article-back">' +
              '<button type="button" class="flip-read-button"><span>Read Article →</span></button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    grid.innerHTML = cardsHtml + noResultsHtml;
    applyCategoryFilter(activeFilter);
  }

  async function initBlog() {
    wireStaticReadButtons();
    wireDynamicCategoryFilter();

    if (!DB.isConfigured()) return;

    try {
      var posts = await DB.fetchPublishedBlogs();
      if (!posts || !posts.length) return;

      postsById = {};
      posts.forEach(function (p) { postsById[p.id] = p; });

      var featured = posts.find(function (p) { return p.is_featured; }) || posts[0];
      var carouselPosts = posts.filter(function (p) { return p.is_carousel; });
      if (!carouselPosts.length) carouselPosts = posts.slice(0, 4);

      renderHeroFeatured(featured);
      renderCarousel(carouselPosts);
      renderArticleCards(posts);

      var spotlightLink = document.querySelector('.spotlight-link');
      if (spotlightLink && featured) {
        spotlightLink.dataset.postId = featured.id;
      }
    } catch (err) {
      console.error('Failed to load blog posts from Supabase:', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBlog);
  } else {
    initBlog();
  }
})();
