/* ==========================================================================
   INNOVEXA TECHNOLOGIES — PORTFOLIO PAGE (SUPABASE INTEGRATION)
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.InnovexaDB;
  var grid = document.querySelector('.project-grid');
  function finishLoading() {
    document.documentElement.classList.remove('products-data-loading');
  }

  if (!grid || !DB) {
    finishLoading();
    return;
  }

  var esc = DB.escapeHtml;

  function formatSequentialLabel(rawLabel, index) {
    var num = String(index + 1).padStart(2, '0');
    var label = String(rawLabel || 'APP / 01').trim();
    var slashIdx = label.indexOf('/');
    var prefix = slashIdx !== -1 ? label.slice(0, slashIdx).trim() : label.replace(/\d+$/, '').trim();
    return (prefix || 'APP') + ' / ' + num;
  }

  function renderProjectCard(project, index) {
    var safeUrl = DB.sanitizeUrl(project.project_url, false) || '#';
    var imgSrc = DB.sanitizeUrl(project.image_url, true);
    var theme = project.art_theme || 'project-art-one';
    var artClass = 'project-art ' + (imgSrc ? 'project-art-has-img ' : '') + esc(theme);
    var tagsText = Array.isArray(project.tags) ? project.tags.join(' · ') : (project.tags || '');
    var seqLabel = formatSequentialLabel(project.code_label, index);
    var imageLoading = index < 3 ? 'eager' : 'lazy';
    var imagePriority = index === 0 ? ' fetchpriority="high"' : '';

    return (
      '<a class="project-card reveal in-view" style="--reveal-i:' + index + '" href="' + esc(safeUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + esc(project.title) + ' in a new tab">' +
        '<div class="' + artClass + '">' +
          (imgSrc ? '<img src="' + esc(imgSrc) + '" alt="' + esc(project.title) + ' preview" loading="' + imageLoading + '"' + imagePriority + ' decoding="async">' : '') +
        '</div>' +
        '<div class="project-copy">' +
          '<span>' + esc(seqLabel) + '</span>' +
          '<small>' + esc(project.category || 'Digital Product') + (project.status_badge ? ' · ' + esc(project.status_badge) : '') + '</small>' +
          '<h3>' + esc(project.title) + '</h3>' +
          '<p>' + esc(project.description) + '</p>' +
          (tagsText ? '<b>' + esc(tagsText) + '</b>' : '') +
          '<span class="project-visit-link">View Product ↗</span>' +
        '</div>' +
      '</a>'
    );
  }

  async function loadPortfolio() {
    if (!DB.isConfigured()) {
      finishLoading();
      return;
    }
    try {
      var projects = await DB.fetchPublishedProjects();
      if (!projects) return;
      if (!projects.length) {
        grid.innerHTML =
          '<div style="grid-column:1/-1;text-align:center;padding:48px 20px;border:1px dashed var(--line-strong);border-radius:16px;color:var(--silver-dim);">' +
            '<p>No published products yet. Add products from the Admin Panel.</p>' +
          '</div>';
        return;
      }
      grid.innerHTML = projects.map(renderProjectCard).join('');
    } catch (err) {
      console.error('Failed to load portfolio from Supabase:', err);
    } finally {
      finishLoading();
    }
  }

  document.addEventListener('DOMContentLoaded', loadPortfolio);
})();
